import { groundHeight } from './low-poly.js';
import { createHerd } from './animals.js';
import { createCanyon, createTumbleweeds, dressForCanyon } from './canyon.js';
import { createSnowfall, createWinterValley, dressForWinter } from './winter.js';
import { COAST_LIFE, createBoats, createCoast, dressForCoast } from './coast.js';
import { JUNGLE_LIFE, createJungle, createWaterfall, dressForJungle } from './jungle.js';
import { SPOOKY_LIFE, createFireflies, createHollow, dressForSpooky } from './spooky.js';
import { SPACE_LIFE, createSpace, dressForSpace } from './space.js';

const CANYON_LIFE = {
  height: groundHeight,
  animals: [
    { name: 'camel', from: [-6, -10.2], to: [5.6, -11], speed: 0.9 },
    { name: 'camel', size: 1.15, from: [-10, -17], to: [9, -18], speed: 1, start: 4 },
    { name: 'camel', size: 0.75, from: [-12.4, -16.6], to: [6.6, -17.4], speed: 1, start: 4 },
    { name: 'camel', size: 1.1, from: [11.5, 7], to: [12, -7], speed: 0.8, start: 3 },
    { name: 'camel', from: [-12, -6], to: [-11.4, 8], speed: 0.8, start: 9 },
    { name: 'vulture', size: 1.3, fly: { x: 0, z: -14, rx: 10, rz: 6, y: 7 }, speed: 2.6 },
    { name: 'vulture', size: 1.2, fly: { x: 3, z: -18, rx: 13, rz: 8, y: 9 }, speed: 2.8, start: 3 },
  ],
};

const WINTER_LIFE = {
  height: groundHeight,
  animals: [
    ...[0, 1, 2].map((i) => ({ name: 'penguin', size: 1 - i * 0.14, from: [-5.6 - i * 1.1, -9.8], to: [5.6 - i * 1.1, -10.4], speed: 0.8 })),
    { name: 'penguin', size: 0.95, from: [7.4, -6], to: [7.2, 2], speed: 0.7, start: 4 },
    { name: 'penguin', size: 0.8, from: [7.6, -7], to: [7.4, 1], speed: 0.7, start: 4 },
    { name: 'penguin', from: [-7.4, 7], to: [-7, -1], speed: 0.75, start: 8 },
    { name: 'seal', from: [5, -12.2], to: [-3, -11.8], speed: 0.6, start: 3 },
    { name: 'seal', size: 1.1, from: [-11.5, -7], to: [-10.8, 2], speed: 0.6 },
  ],
};

// The places a hole can stand in. `build` makes the valley the first time it's needed, `dress` gives a
// freshly built hole the place's materials, `life` is its animals and `weather` whatever else moves while
// the place is shown. The meadow is what the environment and the holes already look like, cows and all
const PLACES = {
  meadow: {},
  canyon: { build: createCanyon, dress: dressForCanyon, life: CANYON_LIFE, weather: createTumbleweeds },
  winter: { build: createWinterValley, dress: dressForWinter, life: WINTER_LIFE, weather: createSnowfall },
  coast: { build: createCoast, dress: dressForCoast, life: COAST_LIFE, weather: createBoats },
  jungle: { build: createJungle, dress: dressForJungle, life: JUNGLE_LIFE, weather: createWaterfall },
  spooky: { build: createHollow, dress: dressForSpooky, life: SPOOKY_LIFE, weather: createFireflies, noDay: true },
  space: { build: createSpace, dress: dressForSpace, life: SPACE_LIFE, noDay: true },
};

export function createScenery(scene, environment, { isTouchDevice }) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const built = new Map([['meadow', { valley: environment.meadow, moving: [] }]]);
  let shown = 'meadow';

  function buildPlace(id) {
    const { build, weather, life } = PLACES[id];
    const place = { valley: build(environment.landmarks), moving: [] };
    if (life) place.moving.push(createHerd(life.animals, life.height));
    if (weather && !calm) place.moving.push(weather({ isTouchDevice }));
    scene.add(place.valley, ...place.moving.map(({ object }) => object));
    built.set(id, place);
  }

  function setVisible(id, visible) {
    const { valley, moving } = built.get(id);
    valley.visible = visible;
    for (const { object } of moving) object.visible = visible;
  }

  return {
    show(id) {
      if (id === shown) return;
      if (!built.has(id)) buildPlace(id);
      setVisible(shown, false);
      setVisible(id, true);
      environment.daylife.visible = !PLACES[id].noDay;
      shown = id;
    },
    dress(hole) {
      PLACES[shown].dress?.(hole);
    },
    update(dt, camera) {
      if (!calm) for (const part of built.get(shown).moving) part.update(dt, camera);
    },
  };
}
