// The stretches of the hole map. Each has its own time of day: `map` colors the drawn map and `look`
// the 3D course while a hole is played from the map
export const WORLDS = [
  {
    id: 'meadow',
    name: 'The Meadow',
    from: 1,
    to: 5,
    map: {
      id: 'meadow',
      far: '#8fd0a0',
      near: '#3f9d59',
      lit: '#ffffff',
      snow: '#ffffff',
      pine: ['#1c6b4a', '#24825a', '#2d9969'],
      water: '#58b9ee',
      sign: '#1d6b52',
    },
    look: {
      sky: [0x2d8be8, 0x74c7f8, 0xfff1d6],
      disc: { color: 0xfff6c4, at: [58, 72, -88] },
      stars: false,
      fog: 0xcde8fb,
      hemi: [0xdaf0ff, 0x5da866, 0.85],
      sun: [0xfff6e5, 1.85],
      rim: [0xa7d8ff, 0.45],
    },
  },
  {
    id: 'sunset',
    name: 'Sunset Ridge',
    from: 6,
    to: 11,
    map: {
      id: 'sunset',
      far: '#ffc07a',
      near: '#c4553f',
      lit: '#ffe3a8',
      snow: '#fff0d2',
      pine: ['#5b2f4c', '#74395a', '#8d4664'],
      water: '#ff9f7d',
      sign: '#8a2f3f',
    },
    look: {
      sky: [0x5a4aa6, 0xff8d6a, 0xffd593],
      disc: { color: 0xfff0b8, at: [44, 26, -100] },
      stars: false,
      fog: 0xffc6a0,
      hemi: [0xffd9bd, 0x7c8f5a, 0.8],
      sun: [0xffb878, 1.95],
      rim: [0xc79bff, 0.6],
    },
  },
  {
    id: 'night',
    name: 'Night Summit',
    from: 12,
    to: 15,
    map: {
      id: 'night',
      far: '#5468b4',
      near: '#232c66',
      lit: '#c9d6ff',
      snow: '#e8eeff',
      pine: ['#131a45', '#1b2558', '#26336f'],
      water: '#7fa4ff',
      sign: '#161d4a',
    },
    look: {
      sky: [0x0a1238, 0x26398a, 0x6f86d6],
      disc: { color: 0xfdf6dc, at: [40, 52, -100] },
      stars: true,
      fog: 0x3a4f96,
      hemi: [0xb4c8ff, 0x3d6a70, 0.95],
      sun: [0xd8e2ff, 1.45],
      rim: [0x8fa8ff, 0.55],
    },
  },
];

export function worldOf(holeId) {
  return WORLDS.find((w) => holeId >= w.from && holeId <= w.to) || WORLDS[0];
}
