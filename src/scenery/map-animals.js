// The animals on the drawn map. Each looks to the right and stands on y = 0, in a box from (-40, -60) to
// (40, 6). hole-map.css moves the parts: `leg` and `leg b` swing in turn, `wing` flaps, `bob` goes up and
// down, `sway` rocks and `leap` jumps out of the water and back

const legs = (color, width, xs, top = -12) =>
  xs.map((x, i) => `<path class="leg${i % 2 ? ' b' : ''}" d="M${x},${top}V0" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`).join('');
const eye = (x, y, r = 1.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#1a2433"/>`;

export const MAP_ANIMALS = {
  // ---------------- The Mountain ----------------
  cow: `${legs('#3d3532', 4, [-14, -8, 8, 14])}<g class="bob">
    <path d="M-19,-29H14L16,-10H-18Z" fill="#fffaf0"/><path d="M-12,-29H-1L-4,-19H-13ZM5,-20L15,-22V-10H4Z" fill="#4a3f3a"/>
    <path d="M12,-37H26L28,-22H15Z" fill="#fffaf0"/><path d="M12,-37H18V-28H13Z" fill="#4a3f3a"/><path d="M20,-27H30V-20H19Z" fill="#f3a7a0"/>${eye(23, -31)}
    <path d="M-19,-28L-24,-14" stroke="#4a3f3a" stroke-width="2"/></g>`,
  sheep: `${legs('#3d3532', 3.4, [-9, -4, 5, 10], -10)}<g class="bob">
    <path d="M-17,-19a7,7 0 0 1 5,-10a8,8 0 0 1 12,-3a8,8 0 0 1 12,3a7,7 0 0 1 4,11a7,7 0 0 1 -7,9H-10a7,7 0 0 1 -7,-10Z" fill="#fff"/>
    <path d="M-16,-15Q0,-4 15,-15a7,7 0 0 1 -6,6H-10a7,7 0 0 1 -6,-6Z" fill="#dfe6ee"/>
    <path d="M13,-32L25,-29L24,-18L16,-17L12,-23Z" fill="#4a3f3a"/><path d="M12,-31L6,-27L13,-26Z" fill="#4a3f3a"/><circle cx="20" cy="-26" r="1.7" fill="#fff"/></g>`,
  camel: `${legs('#b0763c', 3.6, [-15, -9, 8, 14], -18)}<g class="bob">
    <path d="M-19,-17L-17,-31L-11,-43L-5,-33L1,-33L7,-45L13,-32L17,-18L10,-14H-14Z" fill="#d59a55"/>
    <path d="M-11,-43L-5,-33L-9,-14H-14L-19,-17L-17,-31ZM7,-45L13,-32L6,-27L1,-33Z" fill="#e6b26d"/>
    <path d="M12,-29Q22,-26 22,-40L24,-51L34,-51L36,-45L29,-43Q29,-20 15,-18Z" fill="#d59a55"/><path d="M24,-51L22,-55L27,-52Z" fill="#b0763c"/>${eye(28.5, -48)}
    <path d="M-9,-35H5L7,-24H-9Z" fill="#c2482a"/><path d="M-9,-31H6V-28.5H-9Z" fill="#ffc93c"/>
    <path d="M-19,-26L-24,-14" stroke="#b0763c" stroke-width="2"/></g>`,
  lizard: `${legs('#3f8f5a', 3, [-9, -4, 7, 11], -5)}<g class="bob"><path d="M-34,-3Q-20,-3 -13,-9Q0,-15 13,-10L24,-12L30,-7L24,-3H-10Q-20,0 -34,-3Z" fill="#4fae6c"/>
    <path d="M-10,-10L-6,-14L-2,-12L2,-15L6,-12L10,-13L12,-10Z" fill="#ffc93c"/>${eye(24, -8.5)}</g>`,
  penguin: `<g class="waddle"><path d="M-7,0H1V-4H-7ZM3,0H12V-4H3Z" fill="#f2960c"/>
    <path d="M-10,-3Q-14,-22 -7,-34Q1,-46 10,-34Q16,-20 12,-3Z" fill="#27344a"/><path d="M-3,-4Q-6,-20 2,-28Q13,-26 11,-4Z" fill="#fff"/>
    <path d="M9,-36L20,-33L9,-30Z" fill="#f2960c"/><circle cx="6" cy="-36" r="2.6" fill="#fff"/>${eye(6.7, -36)}
    <path class="flap" d="M-7,-27Q-17,-18 -15,-9Q-7,-13 -3,-25Z" fill="#3b4a66"/><path d="M-8,-29H11L12,-25H-9Z" fill="#e2333f"/><path d="M-6,-27L-12,-17L-6,-18L-2,-26Z" fill="#c2282f"/></g>`,
  seal: `<g class="hop"><path d="M-33,-10L-25,-6L-34,1Q-22,2 -17,-3Q-2,3 13,-2Q22,-8 21,-24Q20,-36 11,-36Q2,-35 2,-24Q-10,-24 -25,-7Z" fill="#7d8ea8"/>
    <path d="M8,-3Q19,-8 18,-22Q10,-22 7,-12Z" fill="#b9c6d8"/><path d="M5,-9L17,2H1Z" fill="#647590"/><path d="M19,-31H26L22,-26Z" fill="#3c4a60"/>${eye(15, -30, 1.8)}</g>`,
  butterfly: `<g class="wing"><path d="M0,-28Q-20,-50 -22,-32Q-22,-22 0,-26Q-16,-18 -10,-10Q-4,-8 0,-24Z" fill="#ff8fb8"/><path d="M0,-28Q20,-50 22,-32Q22,-22 0,-26Q16,-18 10,-10Q4,-8 0,-24Z" fill="#ffb84d"/></g>
    <path d="M0,-34V-14" stroke="#3d3532" stroke-width="3" stroke-linecap="round"/>`,
  vulture: `<path class="wing" d="M-2,-26L-30,-44L-36,-34L-20,-26L4,-20ZM2,-26L20,-46L30,-40L20,-28L4,-20Z" fill="#5b4a46"/><path d="M-20,-22L-4,-28L14,-25L16,-19L-4,-17Z" fill="#74605a"/>
    <path d="M13,-26L22,-26L25,-21L17,-19Z" fill="#f0a89a"/><path d="M23,-24L30,-20L23,-20Z" fill="#ffc93c"/>${eye(20, -23, 1.2)}`,
  owl: `<path class="wing" d="M-4,-24L-32,-40L-34,-28L-14,-18ZM4,-24L32,-40L34,-28L14,-18Z" fill="#dfe9f3"/><path d="M-10,-32L-7,-37L-2,-34H3L8,-37L10,-32L9,-14L0,-8L-9,-14Z" fill="#fff"/>
    <circle cx="-4" cy="-27" r="3.4" fill="#ffc93c"/><circle cx="5" cy="-27" r="3.4" fill="#ffc93c"/>${eye(-4, -27)}${eye(5, -27)}<path d="M-1,-24H2L.5,-20Z" fill="#f2960c"/>`,

  // ---------------- Coral Coast ----------------
  crab: `${legs('#c2382f', 3, [-13, -8, 8, 13], -9)}<g class="bob"><path d="M-18,-10Q-16,-23 0,-23Q16,-23 18,-10Q0,-2 -18,-10Z" fill="#e8513f"/><path d="M-12,-17Q0,-22 12,-17" stroke="#ff8a6e" stroke-width="2.5" fill="none"/>
    <path class="flap" d="M-16,-15L-26,-21L-24,-33L-17,-29L-20,-25L-13,-19ZM16,-15L26,-21L24,-33L17,-29L20,-25L13,-19Z" fill="#e8513f"/>
    <path d="M-5,-22V-28M5,-22V-28" stroke="#c2382f" stroke-width="2"/><circle cx="-5" cy="-30" r="3.2" fill="#fff"/><circle cx="5" cy="-30" r="3.2" fill="#fff"/>${eye(-4, -30)}${eye(6, -30)}</g>`,
  turtle: `${legs('#5fae6b', 6, [-12, 10], -5)}<g class="bob"><path d="M16,-12Q18,-24 27,-22Q33,-19 30,-13Q25,-9 17,-8Z" fill="#74c47f"/>${eye(26, -18)}
    <path d="M-21,-6Q-20,-28 -1,-29Q18,-28 20,-6Z" fill="#8a5f34"/><path d="M-12,-9L-15,-17L-6,-25L3,-24L5,-14L-2,-9ZM8,-10L8,-20L15,-14L16,-9Z" fill="#b9834a"/><path d="M-22,-7H21V-3H-22Z" fill="#e6cf8f"/></g>`,
  dolphin: `<g class="leap"><path d="M-30,-14L-24,-24L-17,-20Q-6,-34 10,-31Q21,-29 25,-21L36,-19L25,-15Q8,-14 -4,-16Q-14,-16 -18,-14L-26,-4Z" fill="#4f8fd0"/>
    <path d="M25,-18Q8,-14 -4,-17Q6,-22 23,-21Z" fill="#dff0ff"/><path d="M-3,-29L-6,-41L6,-31ZM2,-17L-4,-7L8,-16Z" fill="#3a74b5"/>${eye(20, -23)}</g>
    <path d="M-34,0Q-26,-7 -18,-1T-2,-1T14,-1T34,0Q0,7 -34,0Z" fill="#fff" opacity=".75"/>`,
  fish: `<g class="sway"><path d="M-22,-17L-34,-28V-6Z" fill="#ffb12e"/><path d="M-24,-17Q-8,-34 12,-29Q26,-24 29,-17Q26,-10 12,-5Q-8,0 -24,-17Z" fill="#ff7a2f"/>
    <path d="M-7,-27Q-3,-17 -7,-6L0,-3Q5,-17 0,-30ZM10,-29Q15,-17 10,-5L15,-6.5Q20,-17 15,-28Z" fill="#fff"/>${eye(22, -20, 2)}<path d="M1,-30L7,-39L11,-29Z" fill="#ffb12e"/></g>`,
  gull: `<path class="wing" d="M0,-26Q-14,-46 -32,-42Q-20,-34 -10,-20ZM2,-26Q12,-46 30,-44Q22,-34 10,-20Z" fill="#dfe8f0"/><path d="M-22,-20Q-6,-30 14,-27Q22,-26 22,-21Q8,-14 -8,-17Z" fill="#fff"/>
    <path d="M21,-25L31,-21L21,-20Z" fill="#ffb12e"/>${eye(17, -23.5, 1.2)}`,

  // ---------------- Lost Jungle ----------------
  elephant: `${legs('#75869c', 7, [-15, -7, 6, 13], -14)}<g class="bob"><path d="M-22,-14Q-24,-42 -4,-42Q16,-42 18,-14Z" fill="#8fa1b8"/>
    <path d="M8,-38Q14,-50 25,-44Q34,-38 32,-24L33,-8Q33,-3 38,-6L37,-1Q28,3 27,-8L25,-20Q14,-14 8,-24Z" fill="#9fb0c6"/><path d="M6,-42Q18,-44 16,-28Q12,-18 4,-24Q0,-34 6,-42Z" fill="#75869c"/>
    <path d="M25,-22L34,-19L25,-18Z" fill="#fffaf0"/>${eye(25, -35, 1.7)}<path d="M-22,-28L-27,-14" stroke="#75869c" stroke-width="2"/></g>`,
  frog: `<g class="hop"><path d="M-18,0Q-22,-12 -9,-14L-1,-2L-6,1ZM8,-8L16,1H8Z" fill="#3f9f4e"/><path d="M-16,-6Q-12,-23 8,-26Q22,-26 22,-15Q20,-6 6,-4Z" fill="#5fc45e"/><path d="M4,-6Q18,-8 21,-15Q12,-13 2,-9Z" fill="#dff5b0"/>
    <circle cx="11" cy="-27" r="4.6" fill="#5fc45e"/><circle cx="11.5" cy="-28" r="3" fill="#fff"/>${eye(12.5, -28)}</g>`,
  monkey: `${legs('#7a4d2c', 4.5, [-9, -4, 7, 12], -12)}<g class="bob"><path class="sway" d="M-12,-20Q-32,-18 -29,-36Q-27,-45 -20,-40" stroke="#7a4d2c" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <path d="M-14,-10Q-15,-27 0,-28L13,-24L14,-10Z" fill="#8f5d36"/><circle cx="16" cy="-33" r="11" fill="#8f5d36"/><circle cx="6" cy="-35" r="4.5" fill="#d9a877"/><path d="M12,-38Q20,-43 25,-36L27,-29Q22,-23 13,-27Z" fill="#edc293"/>${eye(17, -35)}${eye(23, -35)}<path d="M16,-29Q21,-26 25,-30" stroke="#7a4d2c" stroke-width="1.5" fill="none"/></g>`,
  toucan: `<path d="M-30,1H32" stroke="#7a4d2c" stroke-width="4" stroke-linecap="round"/><g class="sway"><path d="M-14,-4L-20,12L-9,-2Z" fill="#20262e"/><path d="M-14,-4Q-16,-28 -2,-36Q12,-40 14,-26Q13,-6 -2,-1Z" fill="#20262e"/>
    <path d="M0,-12Q-2,-30 8,-33Q15,-30 12,-20Q9,-13 0,-12Z" fill="#fff3c4"/><path d="M12,-35Q34,-38 36,-20Q28,-27 13,-25Z" fill="#ff9a2e"/><path d="M28,-33Q36,-28 36,-20Q32,-24 27,-25.5Z" fill="#e2333f"/>${eye(8, -30, 2)}</g>`,
  parrot: `<path class="wing" d="M-2,-26L-24,-46L-32,-40L-18,-22ZM4,-26L16,-48L26,-44L14,-22Z" fill="#2f8fe0"/><path d="M-34,-14L-10,-26L14,-31Q24,-31 24,-23Q14,-16 -8,-18L-30,-10Z" fill="#e2333f"/><path d="M-34,-14L-16,-23L-14,-18L-30,-10Z" fill="#ffc93c"/>
    <path d="M22,-29Q31,-28 28,-20L22,-22Z" fill="#3d3532"/><circle cx="18" cy="-26" r="3" fill="#fff"/>${eye(18.5, -26)}`,
  tiger: `${legs('#d9771f', 5, [-15, -9, 8, 14], -12)}<g class="bob"><path class="sway" d="M-18,-24Q-32,-24 -29,-40" stroke="#e8862a" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M-20,-10V-28L14,-30L17,-10Z" fill="#f2962e"/><path d="M-18,-12H15V-8H-17Z" fill="#fff3dc"/>
    <path d="M-14,-29L-12,-17L-9,-29ZM-4,-29.5L-2,-17L1,-29.5ZM6,-30L7,-19L10,-30Z" fill="#33261d"/><path d="M10,-40L13,-45L18,-41H25L30,-45L32,-39V-28L25,-20H16L10,-28Z" fill="#f2962e"/><path d="M15,-28H30L25,-20H17Z" fill="#fff3dc"/>${eye(17, -33)}${eye(26, -33)}<path d="M20,-28H25L22.5,-25Z" fill="#33261d"/></g>`,

  // ---------------- Spooky Hollow ----------------
  bat: `<path class="wing" d="M0,-28L-14,-42L-36,-36L-28,-26L-20,-28L-14,-20L-7,-24L0,-16L7,-24L14,-20L20,-28L28,-26L36,-36L14,-42Z" fill="#3a2d5e"/><path d="M-8,-30L-7,-41L-2,-35H2L7,-41L8,-30L5,-18H-5Z" fill="#54407f"/>
    <circle cx="-3.2" cy="-29" r="2" fill="#ffc93c"/><circle cx="3.2" cy="-29" r="2" fill="#ffc93c"/>`,
  cat: `${legs('#1f1b2e', 4, [-12, -7, 7, 12], -11)}<g class="bob"><path class="sway" d="M-15,-22Q-28,-22 -24,-44" stroke="#2a2440" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M-17,-9V-23Q-4,-34 12,-24L15,-9Z" fill="#2a2440"/>
    <path d="M8,-38L9,-49L16,-43H21L28,-49L29,-37Q28,-25 18,-25Q9,-26 8,-38Z" fill="#2a2440"/><path d="M12,-37Q15,-40 17,-36ZM21,-36Q24,-40 26,-37Z" fill="#a8ff6e"/><path d="M17,-32H21L19,-30Z" fill="#ff8fb8"/><path d="M6,-26H23V-23H6Z" fill="#f2600c"/></g>`,
  spider: `<g class="bob"><path class="flap" d="M-8,-16L-20,-28L-28,-8M-9,-13L-22,-18L-26,0M8,-16L20,-28L28,-8M9,-13L22,-18L26,0" stroke="#3a2d5e" stroke-width="2.8" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="-3" cy="-17" r="13" fill="#54407f"/><path d="M-8,-25L-3,-20L2,-25L-1,-16L-5,-16Z" fill="#f2600c"/><circle cx="10" cy="-13" r="7.5" fill="#3a2d5e"/><circle cx="9" cy="-15" r="2.4" fill="#fff"/><circle cx="14.5" cy="-14" r="2.4" fill="#fff"/>${eye(9.7, -15, 1.2)}${eye(15, -14, 1.2)}</g>`,
  ghost: `<g class="float"><path d="M-16,-2Q-20,-46 2,-48Q22,-46 18,-4L12,-9L7,-1L1,-8L-5,0L-10,-8Z" fill="#fff" opacity=".93"/><path d="M-16,-2Q-20,-46 2,-48Q-10,-38 -8,-9L-10,-8Z" fill="#cfd8f5"/>
    <ellipse cx="3" cy="-33" rx="2.8" ry="4" fill="#2a2440"/><ellipse cx="12" cy="-33" rx="2.8" ry="4" fill="#2a2440"/><ellipse cx="8" cy="-23" rx="3.4" ry="4.6" fill="#2a2440"/><path d="M-6,-30Q-3,-28 -1,-30M14,-28Q16,-27 18,-29" stroke="#ff9fb8" stroke-width="2"/></g>`,

  // ---------------- Deep Space ----------------
  ufo: `<g class="sway"><path d="M-12,-29Q-10,-45 0,-45Q10,-45 12,-29Z" fill="#a8f5dd" opacity=".9"/><circle cy="-33" r="5" fill="#5fc45e"/>${eye(-1.7, -34)}${eye(2, -34)}
    <path d="M-32,-22Q-22,-32 0,-32Q22,-32 32,-22Q18,-12 0,-12Q-18,-12 -32,-22Z" fill="#c4cee0"/><path d="M-32,-22Q0,-14 32,-22Q18,-12 0,-12Q-18,-12 -32,-22Z" fill="#8a4bd0"/>
    <circle cx="-20" cy="-23" r="2.5" fill="#ffc93c"/><circle cx="-7" cy="-20" r="2.5" fill="#ff5d8f"/><circle cx="7" cy="-20" r="2.5" fill="#ffc93c"/><circle cx="20" cy="-23" r="2.5" fill="#ff5d8f"/></g>`,
  rover: `<g class="bob"><path d="M-20,-22H16L20,-12H-22Z" fill="#fffaf0"/><path d="M-20,-14H19L20,-10H-22Z" fill="#f2600c"/><path d="M-18,-27H4V-23H-18Z" fill="#2f6fc0"/><path d="M10,-22V-38" stroke="#8a96aa" stroke-width="2.5"/><path d="M5,-45H18V-37H5Z" fill="#c4cee0"/><circle cx="15" cy="-41" r="2.5" fill="#1a2433"/></g>
    ${[-15, 0, 15].map((x) => `<g class="spin"><circle cx="${x}" cy="-6" r="6.5" fill="#3a4256"/><path d="M${x - 5},-6H${x + 5}M${x},-11V-1" stroke="#8a96aa" stroke-width="2"/></g>`).join('')}`,
  alien: `${legs('#3f9f4e', 4, [-5, 5], -10)}<g class="bob"><path d="M-9,-8Q-11,-24 0,-24Q11,-24 9,-8Z" fill="#8a4bd0"/><path d="M-16,-34Q-15,-48 0,-48Q15,-48 16,-34Q13,-21 0,-20Q-13,-21 -16,-34Z" fill="#7be06f"/><path d="M-7,-46L-10,-55M7,-46L10,-55" stroke="#4fb84f" stroke-width="2"/><circle cx="-10" cy="-56" r="2.6" fill="#ffc93c"/><circle cx="10" cy="-56" r="2.6" fill="#ffc93c"/>
    <ellipse cx="-5" cy="-35" rx="4.2" ry="5.5" fill="#1a2433"/><ellipse cx="7" cy="-35" rx="4.2" ry="5.5" fill="#1a2433"/><circle cx="-3.5" cy="-37" r="1.4" fill="#fff"/><circle cx="8.5" cy="-37" r="1.4" fill="#fff"/><path d="M-3,-26Q1,-23 5,-26" stroke="#2c7a3a" stroke-width="1.7" fill="none"/></g>`,
  astronaut: `<g class="float"><path d="M-14,-31H-5V-13H-14Z" fill="#aab6c9"/><path d="M-8,-28H9L11,-12L9,-1H2L1,-9L0,-1H-7Z" fill="#fff"/><path class="flap" d="M7,-27L21,-34L23,-29L9,-20Z" fill="#fff"/><circle cx="2" cy="-37" r="11" fill="#fff"/><path d="M0,-43H12Q14,-36 11,-31H0Q-3,-37 0,-43Z" fill="#2b3f66"/><path d="M2,-41H7L4,-34H1Z" fill="#7fb4ff"/><path d="M-3,-22H6V-17H-3Z" fill="#f2600c"/></g>`,
};
