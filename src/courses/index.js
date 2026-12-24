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
import { createCoastHoles } from './coast.js';
import { createJungleHoles } from './jungle.js';
import { createSpookyHoles } from './spooky.js';
import { createSpaceHoles } from './space.js';

// Two holes for each spot on the Mountain
function createMountainHoles() {
  return [
    createCloverLeaf(),
    createPicnicBlanket(),
    createButterflyGarden(),
    createHoneycomb(),
    createDuckPond(),
    createRabbitBurrows(),
    createShepherdsCrook(),
    createCarousel(),
    createBabblingBrook(),
    createHayMaze(),
    createSaguaro(),
    createMineCartCrossing(),
    createSandDunes(),
    createOasis(),
    createRattlesnakeBend(),
    createCanyonLeap(),
    createPinballGulch(),
    createDustDevil(),
    createMesaSteps(),
    createVolcano(),
    createGoatTrail(),
    createGhostTown(),
    createSnowflake(),
    createSkiSlalom(),
    createCurlingClub(),
    createBobsledSpiral(),
    createPenguinParade(),
    createThinIce(),
    createIceCastle(),
    createSkiJump(),
  ];
}

const MAP_BUILDERS = {
  mountain: createMountainHoles,
  coast: createCoastHoles,
  jungle: createJungleHoles,
  spooky: createSpookyHoles,
  space: createSpaceHoles,
};

// The holes that are only on one of the maps. MAP_HOLE_DEFS in shared/course-data.js lists where each stands
export function createMapHoles(mapId) {
  return MAP_BUILDERS[mapId]();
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
