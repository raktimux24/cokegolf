// The maps, and the stretches (worlds) each of them is made of. `place` names the scenery (see
// scenery/index.js) and `look` the light of the 3D course while a hole is played from the map; `map` colors
// the drawn map (see hole-map.js for ridge, tree and summit). `from` and `to` are spots on the map. `walk`
// and `fly` are the animals on the drawn map (see scenery/map-animals.js)
const MOUNTAIN = [
  {
    id: 'meadow',
    name: 'The Meadow',
    place: 'meadow',
    from: 1,
    to: 5,
    walk: ['sheep', 'cow'],
    fly: ['butterfly'],
    map: {
      id: 'meadow',
      far: '#8fd0a0',
      near: '#3f9d59',
      lit: '#ffffff',
      snow: '#ffffff',
      pine: ['#1c6b4a', '#24825a', '#2d9969'],
      sign: '#1d6b52',
    },
    look: {
      sky: [0x2d8be8, 0x74c7f8, 0xfff1d6],
      disc: { color: 0xfff6c4, at: [58, 72, -88] },
      fog: 0xcde8fb,
      hemi: [0xdaf0ff, 0x5da866, 0.85],
      sun: [0xfff6e5, 1.85],
      rim: [0xa7d8ff, 0.45],
    },
  },
  {
    id: 'canyon',
    name: 'Red Rock Canyon',
    place: 'canyon',
    from: 6,
    to: 11,
    walk: ['camel', 'lizard'],
    fly: ['vulture'],
    map: {
      id: 'canyon',
      far: '#f6c184',
      near: '#c4553f',
      lit: '#ffe3a8',
      rock: ['#d9713f', '#b94e30', '#e9955f'],
      cactus: ['#2f7a4d', '#3f8f5a'],
      sign: '#8a2f3f',
    },
    look: {
      sky: [0x2b86d9, 0x86cdf2, 0xffe9c9],
      disc: { color: 0xfff3bd, at: [44, 52, -98] },
      fog: 0xf7dcb8,
      hemi: [0xe4f1ff, 0xd98f5a, 0.9],
      sun: [0xffedcf, 2.0],
      rim: [0xffc69a, 0.45],
    },
  },
  {
    id: 'winter',
    name: 'Winter Summit',
    place: 'winter',
    from: 12,
    to: 15,
    walk: ['penguin', 'seal'],
    fly: ['owl'],
    map: {
      id: 'winter',
      weather: 'snow',
      far: '#f1f8fd',
      near: '#94c3e0',
      lit: '#ffffff',
      snow: '#ffffff',
      pine: ['#2b6d6b', '#3c8683', '#ffffff'],
      sign: '#1f5f86',
      sky: ['#6fa9d6', '#b5d6ec', '#eef6fb'],
    },
    look: {
      sky: [0x6d9fd0, 0xb4d2ea, 0xf0f5fa],
      disc: { color: 0xfffaf0, at: [52, 44, -98] },
      fog: 0xdfeaf4,
      hemi: [0xdcebff, 0x9fb6cf, 0.95],
      sun: [0xfff3e2, 1.75],
      rim: [0xa9c8ff, 0.4],
    },
  },
];

const look = (sky, disc, fog, hemi, sun, rim) => ({ sky, disc: { color: disc[0], at: disc[1] }, fog, hemi, sun, rim });

const COAST = [
  {
    id: 'beach', name: 'Sunny Beach', place: 'coast', from: 1, to: 5, walk: ['crab', 'turtle'], fly: ['gull'],
    map: { id: 'beach', far: '#ffe7ad', near: '#efc074', lit: '#ffffff', ridge: 'dunes', tree: 'palm', sign: '#b4502a' },
    look: look([0x1f86e0, 0x6fcdf5, 0xfff3d2], [0xfff6c4, [58, 72, -88]], 0xd6f0fa, [0xe6f6ff, 0xe8c98a, 0.9], [0xfff4dc, 1.95], [0xa7e4ff, 0.45]),
  },
  {
    id: 'lagoon', name: 'Coral Lagoon', place: 'coast', from: 6, to: 10, walk: ['dolphin', 'fish'], fly: ['gull'],
    map: { id: 'lagoon', far: '#8fe8df', near: '#1f9fb5', lit: '#ffffff', ridge: 'waves', tree: 'coral', sign: '#0f6377' },
    look: look([0x1597d6, 0x63dbe0, 0xe9fff3], [0xfffbe0, [48, 80, -84]], 0xc8f3f0, [0xdffbff, 0x7fd0c0, 0.95], [0xfffaea, 1.9], [0x9fffea, 0.45]),
  },
  {
    id: 'pier', name: 'Sunset Pier', place: 'coast', from: 11, to: 15, walk: ['dolphin', 'crab'], fly: ['gull'],
    map: {
      id: 'pier', far: '#ffb98f', near: '#b04f7c', lit: '#fff0c0', ridge: 'waves', tree: 'palm', summit: 'sea', sign: '#7c2f5e',
      sky: ['#5b4a9c', '#f0789a', '#ffd08a'],
    },
    look: look([0x4d4aa3, 0xf28a8f, 0xffd99a], [0xffe08a, [30, 20, -104]], 0xf6c2a4, [0xffd9cf, 0xc98a86, 0.9], [0xffc58f, 1.75], [0xff9fc4, 0.5]),
  },
];

const JUNGLE = [
  {
    id: 'river', name: 'The Riverbank', place: 'jungle', from: 1, to: 5, walk: ['elephant', 'frog'], fly: ['parrot'],
    map: { id: 'river', far: '#b7e08a', near: '#4f9f49', lit: '#fdffd0', ridge: 'hills', tree: 'broad', sign: '#2c6b35' },
    look: look([0x3a9bd8, 0x9fdcc8, 0xf4ffd8], [0xfff8c0, [50, 70, -88]], 0xcfeec9, [0xe6ffe4, 0x5c9a4a, 0.9], [0xfff6d0, 1.8], [0xb8ffc4, 0.45]),
  },
  {
    id: 'treetops', name: 'The Treetops', place: 'jungle', from: 6, to: 10, walk: ['monkey', 'toucan'], fly: ['parrot', 'butterfly'],
    map: { id: 'treetops', far: '#6fcf97', near: '#1c6a4c', lit: '#e8ffd0', ridge: 'hills', tree: 'broad', sign: '#14503a' },
    look: look([0x2f8fa8, 0x83d3b0, 0xe6ffd0], [0xfdffd0, [44, 66, -92]], 0xb5e6c4, [0xd8ffe4, 0x3f8a55, 0.95], [0xf6ffcf, 1.7], [0x9fffc0, 0.5]),
  },
  {
    id: 'temple', name: 'The Lost Temple', place: 'jungle', from: 11, to: 15, walk: ['tiger', 'elephant'], fly: ['parrot'],
    map: {
      id: 'temple', far: '#d8cb8c', near: '#6d7c45', lit: '#fff6c8', ridge: 'hills', tree: 'broad', summit: 'temple', sign: '#6b4a1f',
      sky: ['#3f8f9a', '#f0c987', '#ffe9b0'],
    },
    look: look([0x3f8fa8, 0xf0cf90, 0xffedbf], [0xffe9a0, [46, 34, -98]], 0xeadba8, [0xfff0cf, 0x8a8a4a, 0.9], [0xffe0a0, 1.85], [0xffd98f, 0.45]),
  },
];

const SPOOKY = [
  {
    id: 'pumpkins', name: 'Pumpkin Patch', place: 'spooky', from: 1, to: 5, walk: ['cat', 'spider'], fly: ['bat'],
    map: { id: 'pumpkins', far: '#d98a5c', near: '#74406a', lit: '#ffd9a0', ridge: 'hills', tree: 'bare', sign: '#a8470f' },
    look: look([0x3a2f78, 0xb0628f, 0xffb07a], [0xffe9b0, [40, 34, -100]], 0xb57f9a, [0xd9c4ff, 0x9a6a5a, 1.05], [0xffc794, 1.6], [0xb48fff, 0.7]),
  },
  {
    id: 'graveyard', name: 'Old Graveyard', place: 'spooky', from: 6, to: 10, walk: ['ghost', 'spider'], fly: ['bat'],
    map: { id: 'graveyard', far: '#8f9fc4', near: '#3d4570', lit: '#dfe8ff', ridge: 'hills', tree: 'bare', weather: 'fireflies', sign: '#2c3357' },
    look: look([0x1b2352, 0x4a5a98, 0x9fb0d8], [0xf4f6ff, [40, 46, -96]], 0x6c7aa8, [0xc4d2ff, 0x56608a, 1.15], [0xd8e2ff, 1.45], [0x9fb4ff, 0.75]),
  },
  {
    id: 'manor', name: 'Haunted Manor', place: 'spooky', from: 11, to: 15, walk: ['ghost', 'cat'], fly: ['bat'],
    map: {
      id: 'manor', far: '#6d58a0', near: '#2e2450', lit: '#d9c4ff', ridge: 'hills', tree: 'bare', summit: 'manor', weather: 'fireflies', sign: '#1f1740',
      sky: ['#120e2e', '#3a2b6b', '#8a5fa8'],
    },
    look: look([0x14102f, 0x432f78, 0xa06fb8], [0xfff3c4, [34, 40, -98]], 0x5d4a88, [0xccb8ff, 0x5a4a80, 1.15], [0xe2d4ff, 1.4], [0xc48fff, 0.8]),
  },
];

const SPACE = [
  {
    id: 'launchpad', name: 'The Launch Pad', place: 'space', from: 1, to: 5, walk: ['rover', 'alien'], fly: ['ufo'],
    map: { id: 'launchpad', far: '#c9bfe6', near: '#6f61ad', lit: '#ffffff', ridge: 'craters', tree: 'crystal', weather: 'stars', sign: '#43358a' },
    look: look([0x15164a, 0x4c4a9c, 0xb79ad8], [0x9fd0ff, [44, 48, -96]], 0x8078b8, [0xdcd6ff, 0x7a6fae, 1.1], [0xfff2e0, 1.75], [0x9fb0ff, 0.6]),
  },
  {
    id: 'asteroids', name: 'Asteroid Belt', place: 'space', from: 6, to: 10, walk: ['astronaut', 'alien'], fly: ['ufo'],
    map: { id: 'asteroids', far: '#8f97dc', near: '#3a3d82', lit: '#dfe6ff', ridge: 'craters', tree: 'crystal', weather: 'stars', sign: '#24275f' },
    look: look([0x0c1038, 0x2f3a80, 0x7f8fd8], [0xffb98f, [44, 44, -98]], 0x5a64a4, [0xd0daff, 0x5f6aa8, 1.15], [0xf4f0ff, 1.65], [0x8fd0ff, 0.65]),
  },
  {
    id: 'farside', name: 'The Far Side', place: 'space', from: 11, to: 15, walk: ['alien', 'rover'], fly: ['ufo'],
    map: {
      id: 'farside', far: '#7a5cc0', near: '#231a52', lit: '#e6d0ff', ridge: 'craters', tree: 'crystal', summit: 'planet', weather: 'stars', sign: '#180f3d',
      sky: ['#070620', '#1f1650', '#54389a'],
    },
    look: look([0x070620, 0x2a1c60, 0x7c4fb0], [0xffd98f, [36, 46, -96]], 0x46357c, [0xd8c8ff, 0x5b4a90, 1.2], [0xf0e4ff, 1.6], [0xff9fe0, 0.7]),
  },
];

export const MAPS = [
  { id: 'mountain', name: 'The Mountain', worlds: MOUNTAIN },
  { id: 'coast', name: 'Coral Coast', worlds: COAST },
  { id: 'jungle', name: 'Lost Jungle', worlds: JUNGLE },
  { id: 'spooky', name: 'Spooky Hollow', worlds: SPOOKY },
  { id: 'space', name: 'Deep Space', worlds: SPACE },
];

// Where the rounds are played
export const HOME_WORLD = MOUNTAIN[0];

export function mapById(id) {
  return MAPS.find((m) => m.id === id) || MAPS[0];
}

// The stretch a map hole stands in. Its number is its spot, whichever hole a player finds there
export function worldOf({ map, number }) {
  const { worlds } = mapById(map);
  return worlds.find((w) => number >= w.from && number <= w.to) || worlds[0];
}
