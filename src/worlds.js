// The stretches of the hole map. `place` names the scenery (see scenery/index.js) and `look` the light
// of the 3D course while a hole is played from the map; `map` colors the drawn map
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
    id: 'sunset',
    name: 'Sunset Ridge',
    place: 'meadow',
    from: 6,
    to: 11,
    map: {
      id: 'sunset',
      far: '#ffc07a',
      near: '#c4553f',
      lit: '#ffe3a8',
      snow: '#fff0d2',
      pine: ['#5b2f4c', '#74395a', '#8d4664'],
      sign: '#8a2f3f',
    },
    look: {
      sky: [0x5a4aa6, 0xff8d6a, 0xffd593],
      disc: { color: 0xfff0b8, at: [44, 26, -100] },
      fog: 0xffc6a0,
      hemi: [0xffd9bd, 0x7c8f5a, 0.8],
      sun: [0xffb878, 1.95],
      rim: [0xc79bff, 0.6],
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

export function worldOf(holeId) {
  return WORLDS.find((w) => holeId >= w.from && holeId <= w.to) || WORLDS[0];
}
