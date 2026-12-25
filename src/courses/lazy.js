// Lazy-loaded course builders for the browser bundle so each themed world (and Daily Sprint)
// downloads as its own Vite chunk on demand instead of bloating initial mobile load.

const mapCache = new Map();
let dailyPromise = null;

const MAP_LOADERS = {
  mountain: async () => {
    const [meadow, gardens, desert, canyon, winter, snowfields] = await Promise.all([
      import('./meadow.js'),
      import('./gardens.js'),
      import('./desert.js'),
      import('./canyon-trails.js'),
      import('./winter.js'),
      import('./snowfields.js'),
    ]);
    return [
      gardens.createCloverLeaf,
      gardens.createPicnicBlanket,
      gardens.createButterflyGarden,
      gardens.createHoneycomb,
      meadow.createDuckPond,
      meadow.createRabbitBurrows,
      gardens.createShepherdsCrook,
      gardens.createCarousel,
      gardens.createBabblingBrook,
      gardens.createHayMaze,
      canyon.createSaguaro,
      canyon.createMineCartCrossing,
      canyon.createSandDunes,
      canyon.createOasis,
      desert.createRattlesnakeBend,
      desert.createCanyonLeap,
      canyon.createPinballGulch,
      canyon.createDustDevil,
      canyon.createMesaSteps,
      canyon.createVolcano,
      canyon.createGoatTrail,
      canyon.createGhostTown,
      snowfields.createSnowflake,
      snowfields.createSkiSlalom,
      winter.createCurlingClub,
      winter.createBobsledSpiral,
      snowfields.createPenguinParade,
      snowfields.createThinIce,
      snowfields.createIceCastle,
      snowfields.createSkiJump,
    ].map((create) => create());
  },
  coast: async () => (await import('./coast.js')).COAST_HOLES.map((create) => create()),
  jungle: async () => (await import('./jungle.js')).JUNGLE_HOLES.map((create) => create()),
  spooky: async () => (await import('./spooky.js')).SPOOKY_HOLES.map((create) => create()),
  space: async () => (await import('./space.js')).SPACE_HOLES.map((create) => create()),
};

export function loadMapHoles(mapId) {
  if (!mapCache.has(mapId)) {
    const loader = MAP_LOADERS[mapId] || MAP_LOADERS.mountain;
    mapCache.set(mapId, loader());
  }
  return mapCache.get(mapId);
}

export function loadDailyHoles() {
  if (!dailyPromise) {
    dailyPromise = Promise.all([import('./playroom.js'), import('./showtime.js')]).then(([playroom, showtime]) => [
      playroom.createHomeRun(),
      playroom.createSweetheart(),
      playroom.createStrike(),
      playroom.createGuitarSolo(),
      playroom.createSunnySideUp(),
      playroom.createSkeletonKey(),
      playroom.createCheckmate(),
      playroom.createToyTrain(),
      playroom.createLuckyDrop(),
      playroom.createFanClub(),
      showtime.createSharkBay(),
      showtime.createPirateShip(),
      showtime.createMoonLanding(),
      showtime.createHalfPipe(),
      showtime.createAroundTheClock(),
    ]);
  }
  return dailyPromise;
}
