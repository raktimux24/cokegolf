// The sound of a place on the map: a soft bed that never stops, and now and then an animal or a gust. It's
// all made on the spot, so there's nothing to download
const between = (min, max) => min + Math.random() * (max - min);

// One gliding note. notes is [seconds from now, pitch] pairs
function sing(ctx, out, { type = 'sine', notes, volume, attack = 0.02 }) {
  const now = ctx.currentTime;
  const end = notes.at(-1)[0];
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  notes.forEach(([at, pitch], i) => {
    if (i === 0) osc.frequency.setValueAtTime(pitch, now + at);
    else osc.frequency.exponentialRampToValueAtTime(pitch, now + at);
  });
  const start = now + notes[0][0];
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + end);
  osc.connect(gain).connect(out);
  osc.start(start);
  osc.stop(now + end + 0.02);
}

const chirp = (pitch, volume) => (ctx, out) => {
  const p = pitch * between(0.85, 1.2);
  const times = Math.floor(between(2, 6));
  for (let i = 0; i < times; i++) {
    const at = i * 0.13;
    sing(ctx, out, { notes: [[at, p], [at + 0.045, p * 1.35], [at + 0.1, p * 0.95]], volume });
  }
};

const gull = (ctx, out) => {
  const p = between(900, 1100);
  for (let i = 0; i < 3; i++) {
    const at = i * 0.36;
    sing(ctx, out, { type: 'triangle', notes: [[at, p], [at + 0.08, p * 1.55], [at + 0.32, p * 0.9]], volume: 0.05 - i * 0.01 });
  }
};

const parrot = (ctx, out) => {
  const p = between(520, 700);
  sing(ctx, out, { type: 'sawtooth', notes: [[0, p], [0.07, p * 2.1], [0.2, p * 1.2]], volume: 0.028 });
  sing(ctx, out, { type: 'sawtooth', notes: [[0.27, p * 1.1], [0.33, p * 2.3], [0.52, p]], volume: 0.024 });
};

const frog = (ctx, out) => {
  for (let i = 0; i < 4; i++) sing(ctx, out, { type: 'square', notes: [[i * 0.11, 150], [i * 0.11 + 0.07, 96]], volume: 0.02 });
};

const owl = (ctx, out) => {
  const p = between(330, 370);
  sing(ctx, out, { notes: [[0, p], [0.22, p * 1.06], [0.4, p * 0.94]], volume: 0.09, attack: 0.08 });
  sing(ctx, out, { notes: [[0.62, p], [0.9, p * 1.05], [1.5, p * 0.86]], volume: 0.1, attack: 0.12 });
};

const moan = (ctx, out) => {
  const p = between(190, 240);
  sing(ctx, out, { notes: [[0, p], [1.1, p * 1.7], [2.8, p * 0.8]], volume: 0.05, attack: 0.9 });
};

const creak = (ctx, out) => {
  sing(ctx, out, { type: 'sawtooth', notes: [[0, 95], [0.35, 150], [0.7, 82]], volume: 0.018, attack: 0.2 });
};

const cicada = (ctx, out) => {
  for (let i = 0; i < 14; i++) sing(ctx, out, { type: 'triangle', notes: [[i * 0.06, 4100], [i * 0.06 + 0.035, 4300]], volume: 0.011, attack: 0.008 });
};

const hawk = (ctx, out) => {
  sing(ctx, out, { type: 'triangle', notes: [[0, 1500], [0.12, 2300], [1.1, 1250]], volume: 0.03, attack: 0.05 });
};

const iceChime = (ctx, out) => {
  const scale = [1318, 1568, 1976, 2349, 2637];
  for (let i = 0; i < 3; i++) {
    const p = scale[Math.floor(Math.random() * scale.length)];
    sing(ctx, out, { notes: [[i * 0.24, p], [i * 0.24 + 1.3, p]], volume: 0.024, attack: 0.01 });
  }
};

const signal = (ctx, out) => {
  const p = between(620, 980);
  [1, 1.5, 1.26, 2].forEach((f, i) => sing(ctx, out, { notes: [[i * 0.13, p * f], [i * 0.13 + 0.1, p * f]], volume: 0.026 }));
};

const sweep = (ctx, out) => {
  const p = between(160, 240);
  sing(ctx, out, { notes: [[0, p], [1.6, p * 4.2], [3.4, p * 1.1]], volume: 0.03, attack: 0.8 });
};

// bed: noise through a filter at `pitch`, that swells `every` so many seconds. hum: long low notes under it
// calls: [seconds between, at least and at most, and what's heard]
const PLACES = {
  meadow: { bed: { pitch: 700, volume: 0.05, every: 9 }, calls: [[2.5, 7, chirp(2700, 0.03)], [6, 14, chirp(3600, 0.018)]] },
  canyon: { bed: { pitch: 420, volume: 0.12, every: 11 }, calls: [[9, 20, hawk], [3, 8, cicada]] },
  winter: { bed: { pitch: 950, volume: 0.07, every: 7 }, calls: [[5, 12, iceChime]] },
  coast: { bed: { pitch: 620, volume: 0.24, every: 6.5, deep: true }, calls: [[6, 14, gull]] },
  jungle: { bed: { pitch: 1900, volume: 0.03, every: 8 }, calls: [[2.5, 6, chirp(2100, 0.03)], [7, 15, parrot], [5, 12, frog], [4, 9, cicada]] },
  spooky: { bed: { pitch: 330, volume: 0.17, every: 8, deep: true }, hum: [55, 82.4], calls: [[8, 17, owl], [10, 22, moan], [7, 16, creak]] },
  space: { bed: { pitch: 180, volume: 0.1, every: 13 }, hum: [65.4, 98, 130.8], calls: [[6, 14, signal], [11, 22, sweep]] },
};

export const AMBIENT_PLACES = Object.keys(PLACES);

function noiseBuffer(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  // The end runs into the start, or every round would begin with a click
  const blend = Math.floor(ctx.sampleRate * 0.1);
  for (let i = 0; i < blend; i++) {
    const t = i / blend;
    data[data.length - blend + i] = data[data.length - blend + i] * (1 - t) + data[i] * t;
  }
  return buffer;
}

export class Ambience {
  constructor(ctx, out = ctx.destination) {
    this.ctx = ctx;
    this.out = out;
    this.place = null;
    this.scene = null;
  }

  // null for quiet
  show(place) {
    if (place === this.place) return;
    this.place = place;
    this.leave();
    if (PLACES[place]) this.enter(PLACES[place]);
  }

  enter({ bed, hum = [], calls }) {
    const { ctx } = this;
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, now);
    out.gain.linearRampToValueAtTime(1, now + 1.6);
    out.connect(this.out);

    this.noise ||= noiseBuffer(ctx);
    const wind = ctx.createBufferSource();
    wind.buffer = this.noise;
    wind.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = bed.pitch;
    const level = ctx.createGain();
    level.gain.value = bed.volume * 0.6;
    const swell = ctx.createOscillator();
    swell.frequency.value = 1 / bed.every;
    const depth = ctx.createGain();
    depth.gain.value = bed.volume * (bed.deep ? 0.45 : 0.25);
    const bright = ctx.createGain();
    bright.gain.value = bed.pitch * 0.4;
    swell.connect(depth).connect(level.gain);
    swell.connect(bright).connect(filter.frequency);
    wind.connect(filter).connect(level).connect(out);

    const sources = [wind, swell];
    hum.forEach((pitch, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = pitch;
      osc.detune.value = i * 5;
      gain.gain.value = 0.03 / (i + 1);
      osc.connect(gain).connect(out);
      sources.push(osc);
    });
    sources.forEach((s) => s.start());

    const scene = { out, sources, timers: new Set() };
    this.scene = scene;
    for (const [min, max, call] of calls) {
      const wait = (seconds) => {
        const timer = setTimeout(() => {
          scene.timers.delete(timer);
          if (ctx.state === 'running') call(ctx, out);
          wait(between(min, max));
        }, seconds * 1000);
        scene.timers.add(timer);
      };
      wait(between(min * 0.3, max * 0.6));
    }
  }

  leave() {
    const { ctx, scene } = this;
    if (!scene) return;
    this.scene = null;
    scene.timers.forEach(clearTimeout);
    const now = ctx.currentTime;
    scene.out.gain.cancelScheduledValues(now);
    scene.out.gain.setTargetAtTime(0, now, 0.25);
    scene.sources.forEach((s) => s.stop(now + 1.4));
    scene.sources[0].onended = () => scene.out.disconnect();
  }
}
