import { HOLE_BY_ID, MAP_HOLE_DEFS } from '../shared/course-data.js';
import {
  createDuckPond,
  createRabbitBurrows,
} from './meadow.js';
import {
  createBabblingBrook,
  createButterflyGarden,
  createCarousel,
  createCloverLeaf,
  createHayMaze,
  createHoneycomb,
  createPicnicBlanket,
  createShepherdsCrook,
} from './gardens.js';
import {
  createCanyonLeap,
  createRattlesnakeBend,
} from './desert.js';
import {
  createDustDevil,
  createGhostTown,
  createGoatTrail,
  createMesaSteps,
  createMineCartCrossing,
  createOasis,
  createPinballGulch,
  createSaguaro,
  createSandDunes,
  createVolcano,
} from './canyon-trails.js';
import {
  createBobsledSpiral,
  createCurlingClub,
} from './winter.js';
import {
  createIceCastle,
  createPenguinParade,
  createSkiJump,
  createSkiSlalom,
  createSnowflake,
  createThinIce,
} from './snowfields.js';
import {
  createCheckmate,
  createFanClub,
  createGuitarSolo,
  createHomeRun,
  createLuckyDrop,
  createSkeletonKey,
  createStrike,
  createSunnySideUp,
  createSweetheart,
  createToyTrain,
} from './playroom.js';
import {
  createAroundTheClock,
  createHalfPipe,
  createMoonLanding,
  createPirateShip,
  createSharkBay,
} from './showtime.js';
import { COAST_HOLES } from './coast.js';
import { JUNGLE_HOLES } from './jungle.js';
import { SPOOKY_HOLES } from './spooky.js';
import { SPACE_HOLES } from './space.js';

// Two holes for each spot on the Mountain
const MOUNTAIN_HOLES = [
  createCloverLeaf,
  createPicnicBlanket,
  createButterflyGarden,
  createHoneycomb,
  createDuckPond,
  createRabbitBurrows,
  createShepherdsCrook,
  createCarousel,
  createBabblingBrook,
  createHayMaze,
  createSaguaro,
  createMineCartCrossing,
  createSandDunes,
  createOasis,
  createRattlesnakeBend,
  createCanyonLeap,
  createPinballGulch,
  createDustDevil,
  createMesaSteps,
  createVolcano,
  createGoatTrail,
  createGhostTown,
  createSnowflake,
  createSkiSlalom,
  createCurlingClub,
  createBobsledSpiral,
  createPenguinParade,
  createThinIce,
  createIceCastle,
  createSkiJump,
];

const MAP_BUILDERS = {
  mountain: MOUNTAIN_HOLES,
  coast: COAST_HOLES,
  jungle: JUNGLE_HOLES,
  spooky: SPOOKY_HOLES,
  space: SPACE_HOLES,
};

// The holes that are only on one of the maps. MAP_HOLE_DEFS in shared/course-data.js lists where each stands,
// in the same order
export function createMapHoles(mapId) {
  return MAP_BUILDERS[mapId].map((create) => create());
}

// One of them, for the server: it has no time to build a whole map while a player waits
export function createMapHole(holeId) {
  const { map } = HOLE_BY_ID.get(holeId);
  const place = MAP_HOLE_DEFS.filter((h) => h.map === map).findIndex((h) => h.id === holeId);
  return MAP_BUILDERS[map][place]();
}

// The holes that are only in the Daily
export function createDailyHoles() {
  return [
    createHomeRun(),
    createSweetheart(),
    createStrike(),
    createGuitarSolo(),
    createSunnySideUp(),
    createSkeletonKey(),
    createCheckmate(),
    createToyTrain(),
    createLuckyDrop(),
    createFanClub(),
    createSharkBay(),
    createPirateShip(),
    createMoonLanding(),
    createHalfPipe(),
    createAroundTheClock(),
  ];
}
