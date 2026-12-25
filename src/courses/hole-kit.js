import * as THREE from 'three';
import { MATS, buildTeeAndCup, seatCupOnSurface } from '../holes.js';
import { HOLE_BY_ID } from '../shared/course-data.js';
import { Faces, eachTile } from './mesh.js';
import { distanceToEdge, isInside, offsetLoop } from './outline.js';

const FLAT = { x: 0, y: 1, z: 0 };
const UP = [0, 1, 0];
const RAIL_WIDTH = 0.16;
const RAIL_TOP = 0.22;
const POST_EVERY = 2.6;
const DEEP = -0.5; // Under the valley floor, so no gap shows below the course

const turfMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.84 });
const cliffMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92 });
const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7b8794, flatShading: true, roughness: 0.55 });

const contains = ({ loop, islands = [] }, x, z) => isInside(loop, x, z) && !islands.some((i) => isInside(i, x, z));

// Every edge of an area, with the rail that stands on it if it has one. Islands have their rails inside
function edgesOf({ loop, islands = [], isOpen = () => false }) {
  return [loop, ...islands].map((points, n) => ({
    points,
    out: n === 0 ? 1 : -1,
    railed: points.map((a, i) => {
      const b = points[(i + 1) % points.length];
      return !isOpen((a.x + b.x) / 2, (a.z + b.z) / 2);
    }),
  }));
}

// ---------------- Ground ----------------
function buildTurf({ loop, islands = [], pattern, cell = 0.5 }, heightAt) {
  const faces = new Faces();
  const isLight = [];
  const top = Math.min(...loop.map((p) => p.z));
  const stripes = (_x, z) => Math.floor(z - top) % 2 === 0;
  eachTile(loop, islands, cell, (tile, midX, midZ) => {
    const pts = tile.map((p) => [p.x, heightAt(p.x, p.z), p.z]);
    const light = (pattern || stripes)(midX, midZ);
    for (let i = 1; i < pts.length - 1; i++) {
      faces.tri(pts[0], pts[i], pts[i + 1], UP);
      isLight.push(light);
    }
  });
  const turf = faces.mesh(turfMat);
  // The scenery calls this to give the ground the colors of its place
  const paint = (light, dark) => {
    const pair = [new THREE.Color(dark), new THREE.Color(light)];
    const colors = isLight.flatMap((on) => {
      const { r, g, b } = pair[on ? 1 : 0];
      return [r, g, b, r, g, b, r, g, b];
    });
    turf.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  };
  paint(0x5ed971, 0x49c25d);
  turf.userData = { kind: 'turf', paint };
  return turf;
}

// Runs along one edge in short steps, so what stands on it follows the ground
function alongEdge(a, b, visit) {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.6));
  const at = (t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, t });
  for (let i = 0; i < steps; i++) visit(at(i / steps), at((i + 1) / steps));
}

const mixPoint = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });

// The earth under the ground. bands are { to, out, color } from the top down for a rocky cliff
function buildBank(edges, heightAt, bands) {
  const faces = new Faces();
  const steps = bands || [{ to: DEEP, out: 0.17 }];
  for (const { points, out, railed } of edges) {
    const rings = [0.17, ...steps.map((s) => s.out)].map((d) => offsetLoop(points, out * d));
    points.forEach((a, i) => {
      const k = (i + 1) % points.length;
      const b = points[k];
      const facing = [rings[0][i].x + rings[0][k].x - a.x - b.x, 0, rings[0][i].z + rings[0][k].z - a.z - b.z];
      // Where there's no rail the ground ends right at the edge, because that's where the ball drops
      const lip = railed[i] ? rings[0] : points;
      alongEdge(a, b, (p, q) => {
        const inner = [p, q].map((e) => [e.x, heightAt(e.x, e.z), e.z]);
        let upper = [p, q].map((e, n) => {
          const o = mixPoint(lip[i], lip[k], e.t);
          return [o.x, inner[n][1] - 0.012, o.z];
        });
        if (bands) faces.color(bands[0].color);
        if (railed[i]) faces.quad(inner[0], inner[1], upper[1], upper[0], UP);
        steps.forEach((step, n) => {
          const ring = rings[n + 1];
          const lower = [p, q].map((e, m) => {
            const o = mixPoint(ring[i], ring[k], e.t);
            return [o.x, Math.min(step.to, upper[m][1]), o.z];
          });
          if (bands) faces.color(step.color);
          faces.quad(upper[0], upper[1], lower[1], lower[0], facing);
          upper = lower;
        });
      });
    });
  }
  const bank = faces.mesh(bands ? cliffMat : MATS.sideSoil, { colored: Boolean(bands) });
  if (bands) bank.userData.kind = 'cliff';
  return bank;
}

// ---------------- Rails ----------------
function buildRails(edges, heightAt) {
  const beams = new Faces();
  const tops = new Faces(); // Only for the scenery, to lay snow on
  const posts = new Faces();
  const caps = [new Faces(), new Faces()];
  let postCount = 0;
  const addPost = (x, z, turn) => {
    const y = heightAt(x, z) - 0.04;
    posts.box(x, y, z, 0.22, 0.4, 0.22, turn);
    caps[postCount++ % 2].box(x, y + 0.4, z, 0.25, 0.07, 0.25, turn);
  };

  for (const { points, out, railed } of edges) {
    const outer = offsetLoop(points, out * RAIL_WIDTH);
    const count = points.length;
    let sincePost = POST_EVERY;
    points.forEach((a, i) => {
      if (!railed[i]) {
        sincePost = POST_EVERY;
        return;
      }
      const k = (i + 1) % count;
      const b = points[k];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const away = [outer[i].x + outer[k].x - a.x - b.x, 0, outer[i].z + outer[k].z - a.z - b.z];
      const toward = away.map((n) => -n);
      const along = [b.x - a.x, 0, b.z - a.z];
      alongEdge(a, b, (p, q) => {
        const ends = [p, q].map((e) => {
          const o = mixPoint(outer[i], outer[k], e.t);
          const y = heightAt(e.x, e.z);
          return { in: [e.x, y, e.z], out: [o.x, y, o.z] };
        });
        const up = ([x, y, z], h) => [x, y + h, z];
        const [s, e] = ends;
        beams.quad(up(s.in, -0.05), up(e.in, -0.05), up(e.in, RAIL_TOP), up(s.in, RAIL_TOP), toward);
        beams.quad(up(s.out, -0.05), up(e.out, -0.05), up(e.out, RAIL_TOP), up(s.out, RAIL_TOP), away);
        beams.quad(up(s.in, RAIL_TOP), up(e.in, RAIL_TOP), up(e.out, RAIL_TOP), up(s.out, RAIL_TOP), UP);
        tops.quad(up(s.in, 0.262), up(e.in, 0.262), up(e.out, 0.262), up(s.out, 0.262), UP);
        tops.quad(up(s.in, RAIL_TOP), up(e.in, RAIL_TOP), up(e.in, 0.262), up(s.in, 0.262), toward);
        if (p.t === 0 && !railed[(i + count - 1) % count]) {
          beams.quad(up(s.in, -0.05), up(s.out, -0.05), up(s.out, RAIL_TOP), up(s.in, RAIL_TOP), along.map((n) => -n));
        }
        if (q.t === 1 && !railed[k]) {
          beams.quad(up(e.in, -0.05), up(e.out, -0.05), up(e.out, RAIL_TOP), up(e.in, RAIL_TOP), along);
        }
      });
      const turn = Math.atan2(along[0], along[2]);
      const post = (n) => addPost((points[n].x + outer[n].x) / 2, (points[n].z + outer[n].z) / 2, turn);
      if (sincePost >= POST_EVERY) {
        post(i);
        sincePost = 0;
      }
      // Long straight rails get posts on the way too
      for (let d = POST_EVERY; d < len - POST_EVERY / 2; d += POST_EVERY) {
        const mid = mixPoint(mixPoint(a, b, d / len), mixPoint(outer[i], outer[k], d / len), 0.5);
        addPost(mid.x, mid.z, turn);
      }
      sincePost += len;
      if (!railed[k]) post(k);
    });
  }

  const beam = beams.mesh(MATS.timber, { castShadow: true });
  beam.userData = { kind: 'rail', topGeometry: () => tops.geometry() };
  return [
    beam,
    posts.mesh(MATS.timberDark, { castShadow: true }),
    caps[0].mesh(MATS.trimOrange, { castShadow: true }),
    caps[1].mesh(MATS.creamWhite, { castShadow: true }),
  ];
}

// ---------------- Props on the course ----------------
export function bumper(x, y, z, r) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const add = (top, bottom, height, up, material) => {
    const part = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, 12), material);
    part.position.y = up;
    part.castShadow = true;
    group.add(part);
  };
  add(r, r * 1.04, 0.34, 0.17, MATS.timberDark);
  add(r + 0.025, r + 0.025, 0.12, 0.16, MATS.trimOrange);
  add(r * 0.72, r * 0.78, 0.06, 0.36, MATS.creamWhite);
  return group;
}

function curlingStone({ r, color }) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r, 0.2, 14), stoneMat);
  body.position.y = 0.12;
  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.62, r * 0.7, 0.06, 14),
    new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.4 })
  );
  lid.position.y = 0.25;
  const grip = new THREE.Mesh(new THREE.BoxGeometry(r * 0.9, 0.07, 0.09), lid.material);
  grip.position.y = 0.34;
  for (const part of [body, lid, grip]) {
    part.castShadow = true;
    group.add(part);
  }
  return group;
}

// ---------------- The Hole ----------------
// Makes a playable hole from its shape. All of a hole's numbers are in one place this way: the rails the
// ball bounces off are the ones that get drawn.
//   areas     the ground, as { loop, islands, isOpen(x, z), pattern(x, z) }. isOpen leaves the rail out on
//             that stretch of the edge. An area with `built: true` is only for rolling on; decorate draws it
//   heightAt  the height of the ground
//   terraced  true when the ground is flat steps, one above the other
//   patches   stretches of other ground, as { type, friction, covers(x, z), push(x, z) }. push is how hard
//             the ground moves the ball along, as { x, z }
//   hazard    what lies outside the areas: { type: 'water' | 'oob', height }
//   cliff     rock bands for the sides (see buildBank)
//   curbs     more walls, as { x1, z1, x2, z2 }, for what decorate draws
//   stones    loose curling stones, as { x, z, r, color }. build(stone) makes them look like something else
//   decorate  adds to the group what's special about the hole, and may return an update(dt, elapsed)
export function makeHole({
  id,
  tee,
  cup,
  camera,
  areas,
  heightAt,
  terraced = false,
  friction = 0.55,
  patches = [],
  hazard = () => ({ type: 'oob', height: -0.35 }),
  cliff,
  curbs = [],
  circles = [],
  movingBoxes = [],
  tunnels,
  stones,
  decorate,
}) {
  const { name, par, number, map } = HOLE_BY_ID.get(id);
  const height = heightAt || (() => 0);
  const grounds = areas.map((area) => ({ area, edges: area.built ? [] : edgesOf(area) }));
  const rails = grounds.flatMap(({ edges }) =>
    edges.flatMap(({ points, railed }) =>
      points.flatMap((a, i) => {
        const b = points[(i + 1) % points.length];
        return railed[i] ? [{ x1: a.x, z1: a.z, x2: b.x, z2: b.z }] : [];
      })
    )
  );
  const walls = [...rails, ...curbs].map((w) => ({ restitution: 0.76, material: 'wood', ...w }));
  const slide = stones?.map((s) => ({ ...s, vx: 0, vz: 0 }));

  function normalAt(x, z) {
    if (!heightAt || terraced) return FLAT;
    const e = 0.03;
    const dx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e);
    const dz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
    const len = Math.hypot(dx, 1, dz);
    return { x: -dx / len, y: 1 / len, z: -dz / len };
  }

  return {
    id,
    name,
    par,
    number,
    map,
    tee,
    cup,
    walls,
    circles,
    movingBoxes,
    tunnels,
    stones: slide,
    windmill: null,
    ledges: true,
    terraced,
    cameraPreset: camera,
    surfaceAt(x, z) {
      // A ball pressed against a rail can be a hair outside the shape
      const onGround =
        areas.some((area) => contains(area, x, z)) ||
        walls.some((w) => distanceToEdge({ x: w.x1, z: w.z1 }, { x: w.x2, z: w.z2 }, x, z) < 0.12);
      if (!onGround) return { normal: FLAT, friction: 0.8, ...hazard(x, z) };
      const patch = patches.find((p) => p.covers(x, z));
      return {
        height: height(x, z),
        normal: normalAt(x, z),
        type: patch?.type || 'fairway',
        friction: patch?.friction ?? friction,
        push: patch?.push?.(x, z),
      };
    },
    buildMesh() {
      const group = new THREE.Group();
      for (const { area, edges } of grounds) {
        if (area.built) continue;
        group.add(buildTurf(area, height), buildBank(edges, height, cliff), ...buildRails(edges, height));
      }
      for (const c of circles) if (!c.built) group.add(bumper(c.x, height(c.x, c.z), c.z, c.r));

      const { group: teeAndCup, cupGroup, flagGroup, flagMesh } = buildTeeAndCup(tee, cup, height);
      group.add(teeAndCup);

      const stoneMeshes = (slide || []).map((stone, i) => {
        Object.assign(stone, stones[i], { vx: 0, vz: 0 }); // Back in place for each new try
        const mesh = (stone.build || curlingStone)(stone);
        group.add(mesh);
        return mesh;
      });

      const update = decorate?.(group, { heightAt: height });
      seatCupOnSurface(group, cupGroup, flagGroup, cup, height(cup.x, cup.z));
      return {
        group,
        flagGroup,
        update(dt, elapsed) {
          flagMesh.rotation.y = Math.sin(elapsed * 3.6) * 0.16;
          stoneMeshes.forEach((mesh, i) => {
            const { x, z, vx } = slide[i];
            mesh.position.set(x, height(x, z), z);
            mesh.rotation.y += vx * dt * 1.4;
          });
          update?.(dt, elapsed);
        },
      };
    },
  };
}
