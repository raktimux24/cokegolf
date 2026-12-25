// What a player's ball looks like. Looks only: nothing here may change how the ball rolls or its size.
// The first choice in each list is what everyone had before looks existed. One with a `map` is the prize for
// winning all the stars on that map

export const SKINS = [
  { id: 'classic', name: 'Classic' },
  { id: 'planet', name: 'Little Planet' },
  { id: 'donut', name: 'Donut' },
  { id: 'orb', name: 'Glow Orb' },
  { id: 'disco', name: 'Disco' },
  { id: 'beach', name: 'Beach Ball' },
  { id: 'snowball', name: 'Snowball', map: 'mountain' },
  { id: 'pearl', name: 'Pearl', map: 'coast' },
  { id: 'tiger', name: 'Tiger', map: 'jungle' },
  { id: 'pumpkin', name: 'Pumpkin', map: 'spooky' },
  { id: 'galaxy', name: 'Galaxy', map: 'space' },
];

export const TRAILS = [
  { id: 'none', name: 'No trail' },
  { id: 'sparkles', name: 'Sparkles' },
  { id: 'fire', name: 'Fire' },
  { id: 'rainbow', name: 'Rainbow' },
  { id: 'snowfall', name: 'Snowfall', map: 'mountain' },
  { id: 'splash', name: 'Sea Spray', map: 'coast' },
  { id: 'leaves', name: 'Leaves', map: 'jungle' },
  { id: 'bats', name: 'Bats', map: 'spooky' },
  { id: 'comet', name: 'Comet', map: 'space' },
];

export const CELEBRATIONS = [
  { id: 'confetti', name: 'Confetti' },
  { id: 'fireworks', name: 'Fireworks' },
  { id: 'bubbles', name: 'Bubbles' },
];

// The ball and the trail a map is worth
export function prizesOf(mapId) {
  return [SKINS, TRAILS].map((list) => list.find((item) => item.map === mapId));
}

function known(list, id) {
  return list.some((item) => item.id === id) ? id : list[0].id;
}

// A look travels and is stored as "skin.trail.celebration". Anything unknown, or from before looks
// existed, falls back to the first choice, so a ghost always has something to wear
export function parseLook(code) {
  const [skin, trail, celebration] = typeof code === 'string' ? code.split('.') : [];
  return {
    skin: known(SKINS, skin),
    trail: known(TRAILS, trail),
    celebration: known(CELEBRATIONS, celebration),
  };
}

// Empty for the look everyone starts with, so ordinary ghosts store nothing
export function lookCode({ skin, trail, celebration }) {
  const code = [skin, trail, celebration].join('.');
  return code === [SKINS[0].id, TRAILS[0].id, CELEBRATIONS[0].id].join('.') ? '' : code;
}
