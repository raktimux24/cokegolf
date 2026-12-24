// The ground of the drawn map: how the hills, the trees and the top of each map look. WORLDS in worlds.js
// names them; a world without a name gets the Mountain's peaks and pines

const lit = (palette) => `url(#map-lit-${palette.id})`;

export const RIDGES = {
  // Soft round hills
  hills: ({ x, y, rise, wide, color, palette }) => {
    const w = wide * 1.25;
    const h = rise * 1.25;
    return (
      `<path d="M${x - w},${y + 1}C${x - w * 0.55},${y - h} ${x + w * 0.55},${y - h} ${x + w},${y + 1}Z" fill="${color}"/>` +
      `<path d="M${x - w},${y + 1}C${x - w * 0.55},${y - h} ${x - w * 0.05},${y - h * 0.9} ${x + w * 0.1},${y + 1}Z" fill="${lit(palette)}"/>`
    );
  },
  // Sand blown to a crest, steep on one side
  dunes: ({ x, y, rise, wide, color, palette }) => {
    const w = wide * 1.3;
    const top = y - rise * 0.95;
    return (
      `<path d="M${x - w},${y + 1}Q${x - w * 0.3},${y - rise * 0.3} ${x},${top}Q${x + w * 0.2},${y - rise * 0.2} ${x + w},${y + 1}Z" fill="${color}"/>` +
      `<path d="M${x - w},${y + 1}Q${x - w * 0.3},${y - rise * 0.3} ${x},${top}Q${x - w * 0.1},${y - rise * 0.3} ${x + w * 0.05},${y + 1}Z" fill="${lit(palette)}"/>`
    );
  },
  // Rolling sea with a line of foam
  waves: ({ x, y, rise, wide, color, palette }) => {
    const w = wide * 1.1;
    const h = Math.min(rise, 40) * 0.75;
    const crest = `M${x - w},${y + 1}Q${x - w * 0.35},${y - h * 0.2} ${x},${y - h}Q${x + w * 0.35},${y - h * 0.2} ${x + w},${y + 1}`;
    return (
      `<path d="${crest}Z" fill="${color}"/><path d="${crest}Z" fill="${lit(palette)}"/>` +
      `<path d="M${x - w * 0.42},${y - h * 0.38}Q${x - w * 0.1},${y - h * 0.75} ${x},${y - h}Q${x + w * 0.1},${y - h * 0.75} ${x + w * 0.42},${y - h * 0.38}" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".7"/>`
    );
  },
  // The rim of a crater, seen from the side
  craters: ({ x, y, rise, wide, color, palette }) => {
    const h = rise * 0.8;
    const rim = `${x - wide * 0.42},${y - h}Q${x},${y - h * 0.62} ${x + wide * 0.42},${y - h}`;
    return (
      `<path d="M${x - wide},${y + 1}Q${x - wide * 0.55},${y - h * 0.25} ${rim}Q${x + wide * 0.55},${y - h * 0.25} ${x + wide},${y + 1}Z" fill="${color}"/>` +
      `<path d="M${x - wide},${y + 1}Q${x - wide * 0.55},${y - h * 0.25} ${x - wide * 0.42},${y - h}Q${x - wide * 0.1},${y - h * 0.7} ${x},${y + 1}Z" fill="${lit(palette)}"/>` +
      `<path d="M${rim}Q${x},${y - h * 1.15} ${x - wide * 0.42},${y - h}Z" fill="#000" opacity=".16"/>`
    );
  },
};

// Middle of the foot at (0, 0), about 30 high
export const TREES = {
  palm: () =>
    '<path d="M0,1Q3,-14 -2,-27" stroke="#9a6a3c" stroke-width="3.6" fill="none"/>' +
    '<path d="M-2,-28Q-15,-34 -19,-20Q-11,-27 -2,-26ZM-2,-28Q12,-34 16,-20Q8,-27 -2,-26Z" fill="#3f9f62"/>' +
    '<path d="M-2,-28Q-13,-40 -19,-31Q-10,-32 -2,-27ZM-2,-28Q8,-41 14,-33Q6,-33 -2,-27Z" fill="#2c7d4d"/><circle cx="-1" cy="-25" r="2.2" fill="#74492c"/>',
  coral: (rand) => {
    const [dark, light] = [['#d8466f', '#ff7a9a'], ['#d98419', '#ffb84d'], ['#7a4bc0', '#a87be6']][Math.floor(rand() * 3)];
    const limbs = 'M0,1V-22M0,-7L10,-15V-24M0,-11L-10,-17V-27M10,-19L16,-25';
    return `<path d="${limbs}" stroke="${dark}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="${limbs}" stroke="${light}" stroke-width="2" stroke-linecap="round" fill="none"/>`;
  },
  broad: () =>
    '<path d="M-2.4,1L-1.6,-14H1.6L2.4,1Z" fill="#6b4a2f"/><path d="M-17,-15Q-19,-28 -6,-31Q3,-41 11,-31Q21,-27 16,-15Q0,-9 -17,-15Z" fill="#2f8a4e"/>' +
    '<path d="M-14,-19Q-14,-28 -4,-29Q3,-37 8,-30Q-1,-28 -3,-21Q-9,-22 -14,-19Z" fill="#5fbf6a"/>',
  bare: () =>
    '<path d="M0,1V-20M0,-9L10,-20V-28M0,-13L-9,-22L-15,-23M10,-20L16,-22M0,-20L-4,-32M0,-18L5,-30" stroke="#2a1f3d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  crystal: (rand) => {
    const [a, b] = [['#7fe8ff', '#3fa8d8'], ['#ff9fe0', '#c85fb0'], ['#b9ff9f', '#5fc06a']][Math.floor(rand() * 3)];
    return `<path d="M-11,1L-13,-10L-8,-17L-3,1ZM-5,1L-4,-22L1,-31L6,-20L6,1ZM5,1L9,-12L14,-8L13,1Z" fill="${a}"/><path d="M-8,-17L-3,1H-7ZM1,-31L6,-20V1H1ZM9,-12L14,-8L13,1H10Z" fill="${b}"/>`;
  },
};

const base = ({ x, y, width, near }, top = 60) => {
  const half = Math.max(300, width * 0.6);
  return `<path d="M${x - half},${y + 330}L${x - half * 0.5},${y + top}Q${x},${y - 20} ${x + half * 0.5},${y + top}L${x + half},${y + 330}Z" fill="${near}"/>`;
};

// What stands behind the last hole. (x, y) is the middle of the hole
export const SUMMITS = {
  // The sun going down behind an island, with a lighthouse
  sea: ({ x, y, width, far }) =>
    `<circle cx="${x}" cy="${y - 6}" r="92" fill="#ffe9a8" opacity=".35"/><circle cx="${x}" cy="${y - 6}" r="66" fill="#fff0b8"/>` +
    `<rect x="0" y="${y + 20}" width="${width}" height="320" fill="${far}"/>` +
    [28, 44, 62].map((d, i) => `<path d="M${x - 90 + i * 22},${y + d}H${x + 90 - i * 22}" stroke="#fff0b8" stroke-width="4" stroke-linecap="round" opacity=".8"/>`).join('') +
    `<path d="M${x - 78},${y + 78}Q${x},${y - 34} ${x + 78},${y + 78}Z" fill="#f2c77a"/>` +
    `<g transform="translate(${x + 112},${y + 34}) scale(1.35)"><path d="M-22,6Q0,-10 22,6Z" fill="#7c4a5e"/><path d="M-8,0L-5,-46H5L8,0Z" fill="#fff"/><path d="M-7.3,-10L-6.6,-20H6.6L7.3,-10ZM-6,-30L-5.3,-40H5.3L6,-30Z" fill="#e2333f"/><path d="M-6,-46H6V-55H-6Z" fill="#ffd35c"/><path d="M-8,-55L0,-63L8,-55Z" fill="#a3283a"/></g>`,
  // A stepped pyramid
  temple: (at) => {
    const { x, y } = at;
    const step = (w, top, h, light) => `<path d="M${x - w},${y + top}H${x + w}V${y + top + h}H${x - w}Z" fill="${light}"/><path d="M${x + w * 0.35},${y + top}H${x + w}V${y + top + h}H${x + w * 0.35}Z" fill="#8f7f52"/>`;
    return (
      base(at, 110) + step(190, 86, 46, '#b8a56e') + step(148, 42, 46, '#c4b27a') + step(108, -2, 46, '#cfbe86') + step(70, -46, 46, '#dccb92') +
      `<path d="M${x - 30},${y - 74}H${x + 30}V${y - 46}H${x - 30}Z" fill="#b8a56e"/><path d="M${x - 38},${y - 82}H${x + 38}V${y - 73}H${x - 38}Z" fill="#dccb92"/><path d="M${x - 8},${y - 68}H${x + 8}V${y - 46}H${x - 8}Z" fill="#3d3524"/>` +
      `<path d="M${x - 24},${y + 132}V${y + 30}H${x + 24}V${y + 132}Z" fill="#e6d8a4"/>` +
      [44, 60, 76, 92, 108].map((d) => `<path d="M${x - 24},${y + d}H${x + 24}" stroke="#a8966a" stroke-width="2.5"/>`).join('') +
      `<path d="M${x - 190},${y + 88}q8,24 4,40M${x - 146},${y + 44}q-6,20 2,34M${x + 104},${y}q8,18 2,34" stroke="#3f8f4a" stroke-width="5" fill="none" stroke-linecap="round"/>`
    );
  },
  // A crooked house on a hill, in front of the moon
  manor: (at) => {
    const { x, y } = at;
    const window = (dx, dy) => `<path d="M${x + dx},${y + dy}h11v15h-11Z" fill="#ffd35c"/><path d="M${x + dx + 5.5},${y + dy}v15M${x + dx},${y + dy + 7}h11" stroke="#2a1f3d" stroke-width="1.6"/>`;
    return (
      `<circle cx="${x}" cy="${y - 52}" r="96" fill="#fff3c4" opacity=".18"/><circle cx="${x}" cy="${y - 52}" r="74" fill="#fff3c4"/>` +
      `${base(at, 78)}<path d="M${x - 84},${y + 60}V${y - 44}H${x + 84}V${y + 60}Z" fill="#33264f"/><path d="M${x - 96},${y - 40}L${x - 60},${y - 98}L${x - 24},${y - 40}ZM${x + 24},${y - 40}L${x + 60},${y - 110}L${x + 96},${y - 40}Z" fill="#1f1633"/>` +
      `<path d="M${x - 30},${y - 44}V${y - 92}H${x + 30}V${y - 44}Z" fill="#3d2e5e"/><path d="M${x - 42},${y - 88}L${x},${y - 140}L${x + 42},${y - 88}Z" fill="#1f1633"/><path d="M${x},${y - 140}V${y - 152}" stroke="#1f1633" stroke-width="3"/>` +
      window(-66, -26) + window(55, -30) + window(-5.5, -80) + window(-68, 14) + window(57, 14)
    );
  },
  // A ringed planet over the edge of a crater
  planet: (at) => {
    const { x, y } = at;
    const [cx, cy] = [x + 8, y - 74];
    const ring = (sweep) => `<path d="M${cx - 116},${cy + 24}A118,30 -14 0 ${sweep} ${cx + 116},${cy - 24}" stroke="#ffd98f" stroke-width="11" fill="none"/>`;
    return (
      `${ring(1)}<circle cx="${cx}" cy="${cy}" r="68" fill="#ff9a6e"/><path d="M${cx - 66},${cy - 14}Q${cx},${cy + 6} ${cx + 66},${cy - 18}L${cx + 68},${cy + 2}Q${cx},${cy + 28} ${cx - 67},${cy + 8}Z" fill="#ffbd8a"/>` +
      `<path d="M${cx + 24},${cy - 63}A68,68 0 0 1 ${cx + 10},${cy + 67}A84,84 0 0 0 ${cx + 24},${cy - 63}Z" fill="#c85f7a" opacity=".7"/>${ring(0)}` +
      `${base(at, 70)}<ellipse cx="${x - 96}" cy="${y + 116}" rx="38" ry="11" fill="#000" opacity=".22"/><ellipse cx="${x + 104}" cy="${y + 92}" rx="28" ry="8" fill="#000" opacity=".22"/>`
    );
  },
};
