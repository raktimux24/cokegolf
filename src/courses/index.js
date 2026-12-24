import { createDuckPond, createRabbitBurrows } from './meadow.js';
import { createCanyonLeap, createRattlesnakeBend } from './desert.js';
import { createBobsledSpiral, createCurlingClub } from './winter.js';

// The holes that are only on the hole map. MAP_HOLE_DEFS in shared/course-data.js lists where each can stand
export function createMapHoles() {
  return [
    createDuckPond(),
    createRabbitBurrows(),
    createRattlesnakeBend(),
    createCanyonLeap(),
    createCurlingClub(),
    createBobsledSpiral(),
  ];
}
