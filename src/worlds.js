// The stretches of the hole map. `place` names the scenery (see scenery/index.js) and `look` the light
// of the 3D course while a hole is played from the map; `map` colors the drawn map. `from` and `to` are
// spots on the map
export const WORLDS = [
  {
    id: 'meadow',
    name: 'The Meadow',
    place: 'meadow',
    from: 1,
    to: 5,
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
    map: {
      id: 'winter',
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

// spot is the place on the map, counted from 1, whichever hole a player finds there
export function worldOf(spot) {
  return WORLDS.find((w) => spot >= w.from && spot <= w.to) || WORLDS[0];
}
