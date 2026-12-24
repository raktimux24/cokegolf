import { createSnowfall, createWinterValley, dressForWinter } from './winter.js';

const FLAKES = 520;
const FLAKES_ON_TOUCH = 260;

// The places a hole can stand in. `build` makes the valley the first time it's needed, `dress` gives a
// freshly built hole the place's materials, and `weather` runs while the place is shown. The meadow is
// what the environment and the holes already look like, so it needs none of them
const PLACES = {
  meadow: {},
  winter: { build: createWinterValley, dress: dressForWinter, weather: createSnowfall },
};

export function createScenery(scene, environment, { isTouchDevice }) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const built = new Map([['meadow', { valley: environment.meadow }]]);
  let shown = 'meadow';

  function buildPlace(id) {
    const { build, weather } = PLACES[id];
    const place = { valley: build(environment.landmarks) };
    scene.add(place.valley);
    if (weather && !calm) {
      place.weather = weather(isTouchDevice ? FLAKES_ON_TOUCH : FLAKES);
      scene.add(place.weather.points);
    }
    built.set(id, place);
  }

  function setVisible(id, visible) {
    const { valley, weather } = built.get(id);
    valley.visible = visible;
    if (weather) weather.points.visible = visible;
  }

  return {
    show(id) {
      if (id === shown) return;
      if (!built.has(id)) buildPlace(id);
      setVisible(shown, false);
      setVisible(id, true);
      shown = id;
    },
    dress(hole) {
      PLACES[shown].dress?.(hole);
    },
    update(dt, camera) {
      built.get(shown).weather?.update(dt, camera);
    },
  };
}
