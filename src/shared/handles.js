// The rules for player handles, for the game and the server alike

export const HANDLE_MIN = 3;
export const HANDLE_MAX = 12;

// Handles that look the same are the same: capitals, spaces, - and _ don't count, and 0 is o, 1 is l or i.
// The migration that made the table of handles spells this out too
export function handleKey(handle) {
  return handle.toLowerCase().replace(/[ _-]/g, '').replace(/o/g, '0').replace(/[li]/g, '1');
}

// AlpineAce was everyone's handle until they typed one, so it can't be anyone's
const EVERYONES = handleKey('AlpineAce');

export function canBeOwned(handle) {
  const key = handleKey(handle);
  return key !== '' && key !== EVERYONES;
}

// Ann and 482 make Ann482, shortened where it has to be
export function numbered(handle, number) {
  const digits = String(number);
  return handle.slice(0, HANDLE_MAX - digits.length).trimEnd() + digits;
}
