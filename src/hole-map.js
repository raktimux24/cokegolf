import { worldOf } from './worlds.js';
import { progress } from './progress.js';
import { everyHoleOpen } from './test-version.js';
import { RIDGES, SUMMITS, TREES } from './scenery/map-land.js';
import { MAP_PROPS } from './scenery/map-props.js';
import { MAP_ANIMALS } from './scenery/map-animals.js';
import { recordText } from './records.js';
import { prizesOf } from './shared/looks.js';
import { lookIcon } from './looks/icons.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const STEP = 122; // Height between two holes on the path
const WORLD_GAP = 128; // Extra climb between two worlds, where the sign stands
const TOP = 330; // Sky above the last hole
const BOTTOM = 275; // Room under hole 1 for the panel
const ROLL_MS = 1200;

// Where each hole sits across the path, from -1 (left) to 1 (right). The last one is on the summit
const BENDS = [-0.1, 0.62, 0.9, 0.25, -0.55, -0.88, -0.2, 0.55, 0.92, 0.3, -0.5, -0.9, -0.3, 0.6, 0];

function randomFrom(seed) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function mix(a, b, t) {
  const part = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * t)).join(',')})`;
}

function starsText(n) {
  return `${n} star${n === 1 ? '' : 's'}`;
}

export function starRow(count) {
  return [1, 2, 3].map((n) => `<i class="star${n <= count ? ' on' : ''}"></i>`).join('');
}

// The full-screen map: a path up the mountain with one stop per hole
export class HoleMap {
  constructor({ onPlay, onClose, onOpenBoard, onOpenMapBoard, onWearPrizes, isMine, ballPicture }) {
    this.cb = { onPlay, onClose, onOpenBoard, onOpenMapBoard, onWearPrizes, isMine, ballPicture };
    this.records = null; // Hole ID -> its record, once the server has answered
    this.selectedId = null;
    this.ballAt = null; // The hole the ball rests on
    this.resumeId = null; // The hole left half played, if any
    this.el = {
      root: document.getElementById('map-overlay'),
      scroll: document.getElementById('map-scroll'),
      scene: document.getElementById('map-scene'),
      name: document.getElementById('map-name'),
      tally: document.getElementById('map-tally'),
      done: document.getElementById('map-done'),
      doneTitle: document.getElementById('map-done-title'),
      prizes: document.getElementById('map-done-prizes'),
      prizeText: document.getElementById('map-done-prize-text'),
      wear: document.getElementById('btn-map-done-wear'),
      progress: document.getElementById('map-progress'),
      stars: document.getElementById('map-stars'),
      title: document.getElementById('map-hole-title'),
      detail: document.getElementById('map-hole-detail'),
      holeStars: document.getElementById('map-hole-stars'),
      record: document.getElementById('btn-map-record'),
      play: document.getElementById('btn-map-play'),
      playLabel: document.getElementById('btn-map-play-label'),
    };
    document.getElementById('btn-map-done-more').addEventListener('click', () => this.cb.onClose());
    document.getElementById('btn-map-done-stay').addEventListener('click', () => this.el.done.classList.add('hidden'));
    this.el.wear.addEventListener('click', () => {
      const [ball, trail] = prizesOf(this.map.id);
      this.cb.onWearPrizes({ skin: ball.id, trail: trail.id });
      this.ball.innerHTML = this.cb.ballPicture();
      this.el.wear.disabled = true;
      this.el.wear.textContent = 'You wear them now';
    });
    document.getElementById('btn-map-board').addEventListener('click', () => this.cb.onOpenMapBoard(this.map));
    document.getElementById('btn-map-close').addEventListener('click', () => this.cb.onClose());
    this.el.play.addEventListener('click', () => {
      this.stopRoll();
      this.cb.onPlay(this.selectedId);
    });
    this.el.record.addEventListener('click', () => this.cb.onOpenBoard(this.selectedId));
    window.addEventListener('resize', () => {
      if (this.visible && this.el.scroll.clientWidth !== this.width) this.draw();
    });
  }

  get visible() {
    return !this.el.root.classList.contains('hidden');
  }

  // map is one of MAPS, and holes are the player's 15 on it
  setMap(map, holes) {
    if (this.map !== map) this.records = null;
    this.map = map;
    this.worlds = map.worlds;
    this.holes = holes;
    this.el.name.textContent = map.name;
  }

  // openedId is a hole that has just been opened: the ball rolls to it from the one before
  show({ selectId, resumeId = null, openedId = null }) {
    this.resumeId = resumeId;
    this.selectedId = selectId;
    this.el.root.classList.remove('hidden');
    this.ballAt = openedId ? this.idBefore(openedId) : selectId;
    this.draw();
    if (openedId) this.rollTo(openedId);
    this.el.play.focus({ preventScroll: true });
  }

  // The hole before this one on the path
  idBefore(holeId) {
    return this.holes[this.holes.findIndex((h) => h.id === holeId) - 1].id;
  }

  hide() {
    this.stopRoll();
    this.el.root.classList.add('hidden');
    this.el.done.classList.add('hidden');
  }

  // All 45 stars are won
  celebrate() {
    this.el.doneTitle.textContent = `${this.map.name} complete!`;
    const [ball, trail] = prizesOf(this.map.id);
    this.el.prizes.innerHTML = lookIcon(ball.id) + lookIcon(trail.id);
    this.el.prizeText.textContent = `The ${ball.name} ball and the ${trail.name} trail are yours. Friends see them on your ghost.`;
    this.el.wear.disabled = false;
    this.el.wear.textContent = 'Wear Them';
    this.el.done.classList.remove('hidden');
  }

  // ---------------- Drawing ----------------
  layout() {
    this.width = this.el.scroll.clientWidth;
    // The widest bend still leaves room for the longest name
    const swing = Math.min((this.width / 2 - 76) / 0.92, 290);
    const count = this.holes.length;
    this.height = TOP + BOTTOM + (count - 1) * STEP + (this.worlds.length - 1) * WORLD_GAP;
    this.stops = this.holes.map((hole, i) => {
      const world = this.worlds.indexOf(worldOf(hole));
      return {
        hole,
        world,
        x: this.width / 2 + BENDS[i] * swing,
        y: this.height - BOTTOM - i * STEP - world * WORLD_GAP,
      };
    });
    this.props = this.placeProps();
  }

  // One drawing beside each hole, on the side of the map the path leaves free
  placeProps() {
    const reach = Math.min(this.width / 2 - 48, 330);
    return this.stops.flatMap(({ world, x, y }, i) => {
      const { id, from } = this.worlds[world];
      const drawings = MAP_PROPS[id];
      if (!drawings) return [];
      const spot = { x: this.width / 2 + (x < this.width / 2 ? reach : -reach), y: y + 34 };
      return this.isClear(spot.x, spot.y - 20)
        ? [{ ...spot, markup: drawings[(i + 1 - from) % drawings.length] }]
        : [];
    });
  }

  propsMarkup() {
    return this.props
      .map(({ x, y, markup }) => `<g transform="translate(${x},${y}) scale(1.25)">${markup}</g>`)
      .join('');
  }

  draw() {
    this.stopRoll();
    this.layout();
    const { width, height } = this;
    this.el.scene.style.height = `${height}px`;
    this.el.scene.innerHTML = '';

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    svg.setAttribute('aria-hidden', 'true');
    const route = this.routePath();
    svg.innerHTML =
      this.skyMarkup() +
      this.slopeMarkup() +
      this.propsMarkup() +
      `<path class="map-route-edge" d="${route}"/><path class="map-route-todo" d="${route}"/>` +
      `<path class="map-route-done" d="${route}"/>`;
    this.el.scene.append(svg);
    this.route = svg.querySelector('.map-route-done');
    this.measureRoute();

    this.addWeather();
    this.addAnimals();
    this.addSigns();
    this.stopEls = new Map(this.stops.map((stop) => [stop.hole.id, this.addStop(stop)]));
    this.ball = document.createElement('div');
    this.ball.className = 'map-ball';
    this.ball.innerHTML = this.cb.ballPicture();
    this.el.scene.append(this.ball);

    this.refresh();
    this.placeBall(this.lengthAt(this.ballAt));
    this.scrollToStop(this.ballAt, false);
  }

  routePath() {
    const pts = this.stops;
    let d = `M${pts[0].x},${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const before = pts[i - 1] || a;
      const after = pts[i + 2] || b;
      const ease = 6.5;
      d +=
        `C${a.x + (b.x - before.x) / ease},${a.y + (b.y - before.y) / ease}` +
        ` ${b.x - (after.x - a.x) / ease},${b.y - (after.y - a.y) / ease} ${b.x},${b.y}`;
    }
    return d;
  }

  // How far along the route each hole is. The route only ever climbs, so its height finds the spot
  measureRoute() {
    const total = this.route.getTotalLength();
    this.stopLengths = new Map(
      this.stops.map(({ hole, y }) => {
        let lo = 0;
        let hi = total;
        for (let i = 0; i < 18; i++) {
          const mid = (lo + hi) / 2;
          if (this.route.getPointAtLength(mid).y > y) lo = mid;
          else hi = mid;
        }
        return [hole.id, lo];
      })
    );
    this.route.style.strokeDasharray = `0 ${total + 1}`;
    this.routeLength = total;
  }

  lengthAt(holeId) {
    return this.stopLengths.get(holeId) ?? 0;
  }

  skyMarkup() {
    const [top, mid, horizon] = this.worlds.at(-1).map.sky;
    const sunX = this.width / 2 + Math.min(this.width * 0.3, 260);
    return (
      `<defs><linearGradient id="map-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/>` +
      `<stop offset=".55" stop-color="${mid}"/><stop offset="1" stop-color="${horizon}"/></linearGradient></defs>` +
      `<rect width="${this.width}" height="${TOP + 160}" fill="url(#map-sky)"/>` +
      `<circle cx="${sunX}" cy="112" r="40" fill="#fff" opacity=".25"/><circle cx="${sunX}" cy="112" r="27" fill="#fffaf0"/>`
    );
  }

  // The mountain, as rows of low-poly peaks. Each row covers the foot of the one behind it
  slopeMarkup() {
    const rand = randomFrom(4207);
    const { width, height, stops } = this;
    const summit = stops[stops.length - 1];
    // The lit side of a peak fades out downwards, so it has no hard foot
    const defs = this.worlds.map(
      ({ map }) =>
        `<linearGradient id="map-lit-${map.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${map.lit}" ` +
        `stop-opacity=".3"/><stop offset="1" stop-color="${map.lit}" stop-opacity="0"/></linearGradient>`
    );
    let out = `<defs>${defs.join('')}</defs>${this.summitMarkup(summit)}`;

    for (let w = this.worlds.length - 1; w >= 0; w--) {
      const world = this.worlds[w];
      const isTopWorld = w === this.worlds.length - 1;
      const first = stops.find((s) => s.world === w);
      const last = stops.findLast((s) => s.world === w);
      const from = isTopWorld ? summit.y + 96 : last.y - 78;
      const to = w === 0 ? height : first.y + WORLD_GAP + 60;
      const rows = Math.round((to - from) / 128);

      for (let r = 0; r <= rows; r++) {
        const y = from + ((to - from) * r) / rows;
        const t = r / rows;
        const color = mix(world.map.far, world.map.near, t);
        const tall = r === 0 && !isTopWorld;
        out += this.ridgeMarkup(y, color, world.map, tall, rand);
        out += this.treesMarkup(y + 34, world.map, rand);
      }
    }
    return out;
  }

  summitMarkup({ x, y }) {
    const { snow, far, near, summit } = this.worlds.at(-1).map;
    if (summit) return SUMMITS[summit]({ x, y, width: this.width, far, near });
    const base = y + 330;
    const half = Math.max(300, this.width * 0.42);
    const top = y - 12;
    const at = (side, down) => `${x + side * half * (down / (base - top))},${top + down}`;
    return (
      `<path d="M${x},${top}L${at(1, base - top)}L${at(-1, base - top)}Z" fill="${mix(far, near, 0.25)}"/>` +
      `<path d="M${x},${top}L${at(1, base - top)}L${x + 34},${base}L${x - 22},${top + 150}Z" fill="${mix(far, near, 0.6)}"/>` +
      `<path d="M${x},${top}L${at(1, 86)}L${x + 26},${top + 66}L${x + 6},${top + 104}L${x - 18},${top + 70}L${at(-1, 96)}Z" fill="${snow}"/>` +
      `<path d="M${x},${top}L${at(1, 86)}L${x + 26},${top + 66}L${x + 6},${top + 104}Z" fill="${mix(snow, far, 0.35)}"/>`
    );
  }

  ridgeMarkup(y, color, palette, tall, rand) {
    const { width } = this;
    const spacing = tall ? 190 : 150;
    const peaks = [];
    for (let x = -spacing * rand(); x < width + spacing; x += spacing * (0.75 + rand() * 0.5)) {
      peaks.push({ x, rise: tall ? 62 + rand() * 58 : 18 + rand() * 34, wide: spacing * (0.6 + rand() * 0.3) });
    }
    let out = `<rect x="0" y="${y}" width="${width}" height="${200}" fill="${color}"/>`;
    for (const { x, rise, wide } of peaks) {
      const top = y - rise;
      if (palette.rock) {
        out += this.mesaMarkup(x, y, wide, rise, color, palette, tall);
        continue;
      }
      if (RIDGES[palette.ridge]) {
        out += RIDGES[palette.ridge]({ x, y, top, rise, wide, color, palette, tall, rand });
        continue;
      }
      const lean = x + wide * (0.05 + rand() * 0.16);
      out +=
        `<path d="M${x - wide},${y + 1}L${x},${top}L${x + wide},${y + 1}Z" fill="${color}"/>` +
        `<path d="M${x - wide},${y + 1}L${x},${top}L${lean},${y + 1}Z" fill="url(#map-lit-${palette.id})"/>`;
      if (tall) {
        const cut = 0.36;
        out +=
          `<path d="M${x},${top}L${x + wide * cut},${top + rise * cut}L${x + wide * 0.1},${top + rise * 0.27}` +
          `L${x - wide * 0.06},${top + rise * 0.46}L${x - wide * cut},${top + rise * cut}Z" fill="${palette.snow}"/>`;
      }
    }
    return out;
  }

  // A flat-topped rock with its lit side to the left. The big ones show their layers
  mesaMarkup(x, y, wide, rise, color, palette, tall) {
    const top = y - rise;
    const half = wide * (tall ? 0.36 : 0.52);
    const at = (side, down) => `${x + side * (half + (wide * 0.8 - half) * (down / rise) ** 2)},${top + down}`;
    const band = (from, to, fill) =>
      `<path d="M${at(-1, rise * from)}L${at(1, rise * from)}L${at(1, rise * to)}L${at(-1, rise * to)}Z" fill="${fill}"/>`;
    const outline = [0, 0.4, 0.75, 1].map((down) => at(1, rise * down));
    const back = [1, 0.75, 0.4, 0].map((down) => at(-1, rise * down));
    let out = `<path d="M${[...outline, ...back].join('L')}Z" fill="${color}"/>`;
    if (tall) {
      out += band(0, 0.16, palette.rock[2]) + band(0.16, 0.4, palette.rock[0]) + band(0.4, 0.52, palette.rock[1]);
    }
    return out + `<path d="M${at(-1, 0)}L${x - half * 0.1},${top}L${x + half * 0.2},${y + 1}L${at(-1, rise)}Z" fill="url(#map-lit-${palette.id})"/>`;
  }

  // Middle of the foot at (0, 0), about 30 high
  cactusMarkup([dark, light]) {
    const limb = (d, width, color) =>
      `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
    return (
      limb('M0,1V-26', 8, dark) + limb('M0,-9H11V-19', 5, dark) + limb('M0,-14H-10V-22', 5, dark) + limb('M-1.5,0V-26', 3, light)
    );
  }

  treesMarkup(y, palette, rand) {
    const { width } = this;
    let out = '';
    const clumps = 2 + Math.round(width / 260);
    for (let i = 0; i < clumps; i++) {
      const cx = rand() * width;
      const cy = y + rand() * 62;
      const trees = 1 + Math.floor(rand() * 3);
      for (let n = 0; n < trees; n++) {
        const x = cx + n * 17 - trees * 8;
        const base = cy + (n % 2) * 7;
        const size = 0.75 + rand() * 0.5;
        const hitsProp = this.props.some((p) => Math.abs(x - p.x) < 62 && Math.abs(base - p.y) < 62);
        if (hitsProp || !this.isClear(x, base - 14)) continue;
        out += `<g transform="translate(${x},${base}) scale(${size})">`;
        if (palette.cactus) {
          if (n < 2) out += this.cactusMarkup(palette.cactus);
          out += '</g>';
          continue;
        }
        if (TREES[palette.tree]) {
          if (n < 2) out += TREES[palette.tree](rand);
          out += '</g>';
          continue;
        }
        out += `<rect x="-1.8" y="-4" width="3.6" height="7" fill="${palette.pine[0]}"/>`;
        [[13, -3, 17], [10.5, -13, 15], [7.5, -22, 14]].forEach(([half, foot, tall], tier) => {
          out += `<path d="M${-half},${foot}L0,${foot - tall}L${half},${foot}Z" fill="${palette.pine[tier]}"/>`;
        });
        out += '</g>';
      }
    }
    return out;
  }

  // Keeps trees off the route, the holes and their names
  isClear(x, y) {
    for (let i = 0; i < this.stops.length; i++) {
      const a = this.stops[i];
      if (Math.abs(x - a.x) < 84 && y > a.y - 62 && y < a.y + 74) return false;
      const b = this.stops[i + 1];
      if (!b || y > a.y + 20 || y < b.y - 20) continue;
      const t = (a.y - y) / (a.y - b.y);
      if (Math.abs(x - (a.x + (b.x - a.x) * t)) < 58) return false;
    }
    return true;
  }

  // Snow, stars or fireflies over the stretches that have them
  addWeather() {
    this.worlds.forEach(({ map }, w) => {
      if (!map.weather) return;
      const { top, bottom } = this.worldSpan(w);
      const sheet = document.createElement('div');
      sheet.className = `map-weather ${map.weather}`;
      sheet.style.top = `${top}px`;
      sheet.style.height = `${bottom - top}px`;
      sheet.innerHTML = '<i></i>';
      this.el.scene.append(sheet);
    });
  }

  worldSpan(w) {
    const bottom = w === 0 ? this.height : this.stops.find((s) => s.world === w).y + WORLD_GAP;
    const top = w === this.worlds.length - 1 ? 0 : this.stops.findLast((s) => s.world === w).y - 40;
    return { top, bottom };
  }

  // Some animals walk to and fro in the gaps between the drawings, on the side the path leaves free. Others
  // fly over the whole map
  addAnimals() {
    const add = (kind, name, style) => {
      const animal = document.createElement('div');
      animal.className = `map-animal ${kind}`;
      animal.innerHTML = `<svg viewBox="-40 -60 80 66" aria-hidden="true">${MAP_ANIMALS[name]}</svg>`;
      for (const [key, value] of Object.entries(style)) animal.style.setProperty(key, value);
      this.el.scene.append(animal);
    };
    this.stops.slice(0, -1).forEach((a, i) => {
      const b = this.stops[i + 1];
      const { walk, from } = this.worlds[a.world];
      if (a.world !== b.world) return;
      const onLeft = (a.x + b.x) / 2 > this.width / 2;
      const y = (a.y + b.y) / 2 + 22;
      // From near the edge of the map to where the path comes close
      let near = onLeft ? 44 : this.width - 44;
      const step = onLeft ? 6 : -6;
      while (Math.abs(near - this.width / 2) < this.width && this.isClear(near + step * 6, y - 16)) near += step;
      const start = onLeft ? 44 : this.width - 44;
      const go = near - start;
      if (Math.abs(go) < 24) return;
      add('walk', walk[(i + 1 - from + walk.length) % walk.length], {
        left: `${Math.min(start, near)}px`,
        top: `${y}px`,
        '--go': `${Math.abs(go)}px`,
        '--time': `${(Math.abs(go) / 11 + 7).toFixed(1)}s`,
        '--from': `${-(i * 3.7).toFixed(1)}s`,
      });
    });
    this.worlds.forEach(({ fly }, w) => {
      const { top, bottom } = this.worldSpan(w);
      [0.3, 0.72].forEach((part, n) =>
        add(n ? 'fly back' : 'fly', fly[n % fly.length], {
          top: `${Math.max(120, top + (bottom - top) * part)}px`,
          '--go': `${this.width + 100}px`,
          '--time': `${19 + n * 6 + w * 2}s`,
          '--from': `${-(w * 7 + n * 11)}s`,
        })
      );
    });
  }

  addSigns() {
    this.signs = this.worlds.map((world, w) => {
      const first = this.stops.find((s) => s.world === w);
      const sign = document.createElement('div');
      sign.className = 'map-sign';
      sign.style.setProperty('--sign', world.map.sign);
      sign.style.left = `${this.width / 2}px`;
      sign.style.top = `${first.y + 110}px`;
      sign.innerHTML = '<strong></strong><span></span>';
      sign.firstChild.textContent = world.name;
      this.el.scene.append(sign);
      return sign;
    });
  }

  addStop({ hole, x, y, world }) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'map-stop';
    btn.style.left = `${x}px`;
    btn.style.top = `${y}px`;
    btn.style.setProperty('--sign', this.worlds[world].map.sign);
    btn.innerHTML =
      '<span class="map-stop-disc"><span class="map-stop-num"></span>' +
      '<svg class="map-lock" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7.5a5 5 0 0 1 10 0V10" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><rect x="4.5" y="10" width="15" height="11" rx="3" fill="currentColor"/></svg></span>' +
      '<span class="map-stop-stars"></span><span class="map-stop-name"></span>';
    btn.querySelector('.map-stop-num').textContent = String(hole.number);
    btn.querySelector('.map-stop-name').textContent = hole.name;
    btn.addEventListener('click', () => this.select(hole.id));
    this.el.scene.append(btn);
    return btn;
  }

  // ---------------- State ----------------
  setRecords(records) {
    this.records = records;
    if (this.visible) this.refresh();
  }

  holdsRecord(holeId) {
    const record = this.records?.get(holeId);
    return Boolean(record) && this.cb.isMine(record.id);
  }

  // Brings the signs, stops and panel up to date. A hole the ball is still rolling to stays shut
  refresh() {
    const total = this.holes.length;
    this.el.progress.textContent = everyHoleOpen ? 'Test: all holes open' : `${progress.map.finishedCount} of ${total} holes`;
    this.el.stars.textContent = `${progress.map.starCount} / ${total * 3}`;

    for (const { hole } of this.stops) {
      const el = this.stopEls.get(hole.id);
      const best = progress.bestOn(hole.id);
      const open = progress.isOpen(hole.id) && hole.id !== this.rollingTo;
      const stars = progress.starsOn(hole.id);
      el.classList.toggle('crowned', this.holdsRecord(hole.id));
      el.classList.toggle('locked', !open);
      el.classList.toggle('done', Boolean(best));
      el.classList.toggle('next', open && !best);
      el.classList.toggle('selected', hole.id === this.selectedId);
      el.querySelector('.map-stop-stars').innerHTML = best ? starRow(stars) : '';
      el.setAttribute(
        'aria-label',
        `Hole ${hole.number}, ${hole.name}. ${best ? starsText(stars) : open ? 'Open' : 'Locked'}` +
          (this.holdsRecord(hole.id) ? '. You have the record' : '')
      );
    }

    const complete = progress.map.isComplete;
    this.el.tally.classList.toggle('complete', complete);
    if (complete) this.el.progress.textContent = 'Complete';

    this.worlds.forEach((world, w) => {
      const first = this.holes[world.from - 1].id;
      const reached = progress.isOpen(first) && first !== this.rollingTo;
      this.signs[w].classList.toggle('locked', !reached);
      this.signs[w].lastChild.textContent = reached
        ? `Holes ${world.from} to ${world.to}`
        : `Opens after hole ${world.from - 1}`;
    });
    this.showDoneRoute(this.lengthAt(this.furthestId()));
    this.refreshPanel();
  }

  // The end of the walked part of the route
  furthestId() {
    const reached = this.holes[progress.reach - 1].id;
    return reached === this.rollingTo ? this.idBefore(reached) : reached;
  }

  refreshPanel() {
    const hole = this.holes.find((h) => h.id === this.selectedId);
    const best = progress.bestOn(hole.id);
    const open = progress.isOpen(hole.id);
    const stars = progress.starsOn(hole.id);
    this.el.title.textContent = `${hole.number}. ${hole.name}`;
    this.el.holeStars.innerHTML = starRow(stars);
    this.el.holeStars.setAttribute('aria-label', starsText(stars));

    if (!open) {
      this.el.detail.textContent = `Finish hole ${hole.number - 1} to open this one.`;
    } else if (!best) {
      this.el.detail.textContent = `Par ${hole.par}. Beat it for 3 stars.`;
    } else {
      const goal = stars === 3 ? '' : stars === 2 ? ' One less gets 3 stars.' : ` Take ${hole.par} for 2 stars.`;
      this.el.detail.textContent = `Par ${hole.par}. Your best is ${best}.${goal}`;
    }
    const record = this.records?.get(hole.id);
    this.el.record.classList.toggle('hidden', !this.records);
    this.el.record.textContent = !record
      ? 'No record yet. Set the first!'
      : `👑 ${this.holdsRecord(hole.id) ? 'You' : record.nickname}: ${recordText(record)}`;
    this.el.play.disabled = !open;
    this.el.playLabel.textContent = !open
      ? 'Locked'
      : hole.id === this.resumeId
      ? 'Keep Playing'
      : best
      ? 'Play Again'
      : 'Play';
  }

  select(holeId) {
    this.stopRoll();
    this.selectedId = holeId;
    for (const [id, el] of this.stopEls) el.classList.toggle('selected', id === holeId);
    if (progress.isOpen(holeId)) this.placeBall(this.lengthAt((this.ballAt = holeId)));
    this.refreshPanel();
  }

  scrollToStop(holeId, smooth = true) {
    const stop = this.stops.find((s) => s.hole.id === holeId);
    const top = stop.y - this.el.scroll.clientHeight * 0.52;
    this.el.scroll.scrollTo({ top, behavior: smooth ? 'smooth' : 'instant' });
  }

  // ---------------- Ball ----------------
  placeBall(length) {
    const p = this.route.getPointAtLength(length);
    this.ball.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${length * 2}deg)`;
    return p;
  }

  showDoneRoute(length) {
    this.route.style.strokeDasharray = `${length} ${this.routeLength + 1}`;
  }

  rollTo(holeId) {
    this.rollingTo = holeId;
    this.selectedId = holeId;
    this.refresh();
    const from = this.lengthAt(this.ballAt);
    const to = this.lengthAt(holeId);
    const finish = () => {
      this.rollingTo = null;
      this.ballAt = holeId;
      this.placeBall(to);
      this.refresh();
      this.stopEls.get(holeId).classList.add('opening');
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish();
      this.scrollToStop(holeId, false);
      return;
    }
    const height = this.el.scroll.clientHeight * 0.52;
    const began = performance.now() + 350;
    const frame = (now) => {
      const t = Math.min(1, Math.max(0, (now - began) / ROLL_MS));
      const eased = 1 - (1 - t) ** 3;
      const p = this.placeBall(from + (to - from) * eased);
      this.showDoneRoute(from + (to - from) * eased);
      this.el.scroll.scrollTop = p.y - height;
      if (t < 1) this.rollFrame = requestAnimationFrame(frame);
      else finish();
    };
    this.rollFrame = requestAnimationFrame(frame);
  }

  // Leaves the map as it will be once the ball has arrived
  stopRoll() {
    cancelAnimationFrame(this.rollFrame);
    if (!this.rollingTo) return;
    this.ballAt = this.rollingTo;
    this.rollingTo = null;
    this.placeBall(this.lengthAt(this.ballAt));
    this.refresh();
  }
}
