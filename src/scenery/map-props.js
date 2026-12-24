// Little drawings that give a stretch of the map its place. Each stands on (0, 0) and is about 60 wide

const cabin = `
  <path d="M-30,0V-20H30V0Z" fill="#8a5a3a"/>
  <path d="M-30,-7H30M-30,-13.5H30" stroke="#6b432a" stroke-width="1.6"/>
  <path d="M-24,-20L0,-42L24,-20Z" fill="#7a4d31"/>
  <path d="M13,-34V-49H22V-26Z" fill="#7c8ca3"/><path d="M11.5,-52H23.5V-47H11.5Z" fill="#fff"/>
  <path d="M-38,-17L0,-50L38,-17L33,-13L0,-41L-33,-13Z" fill="#fff"/>
  <path d="M-38,-17L0,-50L0,-41L-33,-13Z" fill="#dce9f6"/>
  <path d="M-5.5,0V-14H5.5V0Z" fill="#4a2d1e"/>
  <path d="M-22,-15H-12V-6H-22ZM12,-15H22V-6H12Z" fill="#ffc65c"/>
  <path d="M-36,2Q-20,-5 0,1T36,2Q0,8 -36,2Z" fill="#fff"/>`;

const snowman = `
  <circle cy="-10" r="12" fill="#fff"/><circle cy="-27" r="8.5" fill="#fff"/><circle cy="-40" r="6.5" fill="#fff"/>
  <path d="M0,2A12,12 0 0 0 8,-19A8.5,8.5 0 0 0 5,-34A6.5,6.5 0 0 0 0,-46.5Z" fill="#cfe0f0"/>
  <path d="M-7,-35H7V-31H-7ZM3,-32H7V-21H3Z" fill="#f2600c"/>
  <path d="M-8,-45.5H8V-43.5H-8ZM-5,-54H5V-45H-5Z" fill="#2d333b"/>
  <path d="M0,-40L-9,-38L0,-37.5Z" fill="#f2600c"/><circle cx="-3" cy="-41.5" r="1" fill="#1a2433"/>`;

const pond = `
  <path d="M-34,-4L-20,-13L8,-15L30,-9L35,-1L18,7L-14,8Z" fill="#fff"/>
  <path d="M-28,-4L-17,-10L7,-12L25,-7L29,-1L15,4L-12,5Z" fill="#8fd0ee"/>
  <path d="M-17,-10L7,-12L-2,-3L-20,0Z" fill="#c4ebfa"/>
  <path d="M-6,1L4,-5L16,-3M4,-5L6,-10" stroke="#fff" stroke-width="1.3" fill="none"/>`;

const iceSpikes = `
  <path d="M-20,1L-13,-24L-5,1Z" fill="#a9dcf2"/><path d="M-13,-24L-5,1H-12Z" fill="#7fc0e0"/>
  <path d="M-9,1L2,-44L13,1Z" fill="#c4ebfa"/><path d="M2,-44L13,1H3Z" fill="#8fd0ee"/>
  <path d="M8,1L16,-19L23,1Z" fill="#a9dcf2"/><path d="M16,-19L23,1H16Z" fill="#7fc0e0"/>
  <path d="M-26,2Q0,-5 28,2Q0,7 -26,2Z" fill="#fff"/>`;

const arch = `
  <path d="M-34,2L-30,-30L-18,-46L4,-50L24,-42L33,-22L36,2H20L17,-18L8,-30L-6,-32L-15,-22L-17,2Z" fill="#c65f38"/>
  <path d="M-34,2L-30,-30L-18,-46L4,-50L24,-42L8,-30L-6,-32L-15,-22L-17,2Z" fill="#e08a55"/>
  <path d="M-30,-30L-18,-46L4,-50L24,-42L14,-40L0,-42L-14,-37Z" fill="#f0b07a"/>
  <path d="M-33,-10L-16,-13L-17,-6L-34,-2ZM18,-11L35,-13L36,-5L19,-4Z" fill="#a8452b" opacity=".55"/>
  <path d="M-42,3Q-24,-3 -12,2T14,2T42,3Q0,9 -42,3Z" fill="#f2b777"/>`;

const waterTower = `
  <path d="M-15,2L-12,-24M15,2L12,-24M-14,-4L12,-20M14,-4L-12,-20" stroke="#74492c" stroke-width="3" fill="none"/>
  <path d="M-17,-26H17V-22H-17Z" fill="#5d3a26"/><path d="M-14,-47H14V-26H-14Z" fill="#b07c52"/>
  <path d="M3,-47H14V-26H3Z" fill="#8f6240"/><path d="M-15,-43H15V-40.5H-15ZM-15,-32H15V-29.5H-15Z" fill="#5b4a42"/>
  <path d="M-18,-46L0,-59L18,-46Z" fill="#c2482a"/><path d="M0,-59L18,-46H3Z" fill="#9c3520"/>`;

const mineCart = `
  <path d="M-32,3H32" stroke="#5b4a46" stroke-width="2.6"/>
  <path d="M-24,1V6M-8,1V6M8,1V6M24,1V6" stroke="#74492c" stroke-width="4"/>
  <circle cx="-11" cy="-20" r="6.5" fill="#fffaf0"/><circle cx="1" cy="-23" r="6.5" fill="#fff"/><circle cx="12" cy="-20" r="6.5" fill="#f1e6d4"/>
  <path d="M-23,-19H23L17,-3H-17Z" fill="#6d5a55"/><path d="M4,-19H23L17,-3H4Z" fill="#54443f"/>
  <path d="M-25,-21H25V-17H-25Z" fill="#8a746d"/>
  <circle cx="-10" cy="-1" r="5" fill="#3a3131"/><circle cx="10" cy="-1" r="5" fill="#3a3131"/>`;

const oasis = `
  <path d="M-34,-2L-18,-9L10,-11L32,-6L34,2L14,9L-18,8Z" fill="#6fa84a"/>
  <path d="M-27,-1L-14,-6L9,-8L26,-4L27,1L12,6L-14,5Z" fill="#2cc3bb"/><path d="M-14,-6L9,-8L-2,0L-20,2Z" fill="#8ae6dc"/>
  <path d="M-16,-5Q-13,-24 -19,-40" stroke="#8a5a34" stroke-width="4" fill="none"/>
  <path d="M-19,-41Q-34,-46 -38,-32Q-29,-37 -19,-39ZM-19,-41Q-4,-47 1,-33Q-8,-38 -19,-39Z" fill="#3f8f5a"/>
  <path d="M-19,-41Q-29,-55 -37,-48Q-28,-47 -19,-40ZM-19,-41Q-11,-56 -2,-50Q-11,-48 -19,-40Z" fill="#2f7a4d"/>`;

const pond2 = `
  <path d="M-34,-3Q-30,-15 0,-15Q32,-14 34,-3Q28,8 0,8Q-30,8 -34,-3Z" fill="#7fc98e"/><path d="M-28,-3Q-24,-11 0,-11Q26,-10 28,-3Q22,4 0,4Q-24,4 -28,-3Z" fill="#4fb4e0"/>
  <path d="M-14,-6Q-6,-9 4,-7M2,-1Q10,-3 18,-1" stroke="#c4ebfa" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M24,-4V-26M29,-3V-20" stroke="#3f8f4a" stroke-width="2.2"/><path d="M22.5,-32H25.5V-23H22.5ZM27.5,-26H30.5V-18H27.5Z" fill="#8a5a34"/>`;

const windmill = `
  <path d="M-11,2L-7,-34H7L11,2Z" fill="#fffaf0"/><path d="M1,2V-34H7L11,2Z" fill="#e6dccb"/>
  <path d="M-10,-6L-9,-14H9L10,-6Z" fill="#f2600c"/><path d="M-10,-34L0,-47L10,-34Z" fill="#f2600c"/>
  <path d="M-3,2V-6H3V2Z" fill="#74492c"/>
  <path d="M0,-34L-22,-50M0,-34L16,-56M0,-34L22,-18M0,-34L-16,-12" stroke="#8a5a34" stroke-width="2"/>
  <path d="M-8,-42L-24,-54L-27,-50L-11,-38ZM8,-42L20,-58L16,-61L4,-45ZM8,-26L24,-14L27,-18L11,-30ZM-8,-26L-20,-10L-16,-7L-4,-23Z" fill="#fffaf0"/>
  <circle cy="-34" r="3" fill="#c2482a"/>`;

const hay = `
  <path d="M-34,2Q0,-5 34,2Q0,8 -34,2Z" fill="#57ad6c"/><circle cx="-10" cy="-15" r="16" fill="#e8b84a"/><circle cx="-10" cy="-15" r="10.5" fill="none" stroke="#c4922c" stroke-width="2.4"/><circle cx="-10" cy="-15" r="4.5" fill="none" stroke="#c4922c" stroke-width="2.4"/>
  <path d="M-10,-31H20A9,16 0 0 1 20,1H-10A16,16 0 0 0 -10,-31Z" fill="#d6a238"/><path d="M8,-31Q16,-15 8,1" stroke="#b5822a" stroke-width="2" fill="none"/>`;

// ---------------- Coral Coast ----------------
const sandcastle = `
  <path d="M-34,2Q-20,-6 0,-5T34,2Q0,8 -34,2Z" fill="#e6b96a"/>
  <path d="M-26,0V-26H-12V-14H12V-26H26V0Z" fill="#f2cf8a"/><path d="M4,0V-14H12V-26H26V0Z" fill="#dcae62"/>
  <path d="M-29,-26H-9V-31H-13V-28H-17V-31H-21V-28H-25V-31H-29ZM9,-26H29V-31H25V-28H21V-31H17V-28H13V-31H9Z" fill="#f2cf8a"/>
  <path d="M-19,-31V-46M19,-31V-46" stroke="#8a5f34" stroke-width="2"/><path d="M-19,-46L-7,-42L-19,-38Z" fill="#f2600c"/><path d="M19,-46L31,-42L19,-38Z" fill="#2f8fe0"/>
  <path d="M-6,0V-5A6,6 0 0 1 6,-5V0Z" fill="#8a5f34"/>`;

const parasol = `
  <path d="M-32,1L-4,-7L30,-1L4,8Z" fill="#fff"/><path d="M-25,-1L3,-9L10,-7L-18,3ZM-10,4L18,-5L25,-3L-3,7Z" fill="#2f8fe0"/>
  <path d="M8,-3L-2,-44" stroke="#fffaf0" stroke-width="3"/>
  <path d="M-34,-24Q-30,-50 -3,-49Q24,-48 26,-34Q-4,-42 -34,-24Z" fill="#f2600c"/>
  <path d="M-20,-31Q-18,-47 -3,-49Q-8,-42 -8,-35.5ZM6,-37Q4,-44 -3,-49Q16,-47 17,-36.5Z" fill="#fffaf0"/>
  <circle cx="24" cy="-7" r="7" fill="#ffc93c"/><path d="M24,-14Q29,-7 24,0Q19,-7 24,-14Z" fill="#e2333f"/>`;

const sailboat = `
  <path d="M-28,-10H28L18,2H-18Z" fill="#8a4a2f"/><path d="M-28,-10H28L25,-6H-25Z" fill="#fffaf0"/>
  <path d="M0,-10V-58" stroke="#5d3a26" stroke-width="2.6"/><path d="M3,-56Q26,-34 25,-14H3Z" fill="#fff"/><path d="M-3,-50L-22,-14H-3Z" fill="#f2600c"/>
  <path d="M-38,3Q-28,-3 -19,2T0,2T19,2T38,3Q0,10 -38,3Z" fill="#fff" opacity=".8"/>`;

const reef = `
  <path d="M-32,3Q-22,-9 0,-8T32,3Q0,9 -32,3Z" fill="#e8c98a"/>
  <path d="M-16,-3V-30M-16,-12L-27,-20V-30M-16,-17L-7,-25V-35" stroke="#ff5d8f" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <path d="M12,-4Q0,-14 6,-28Q14,-40 26,-28Q33,-15 20,-4Z" fill="#a87be6"/><path d="M12,-8Q8,-18 12,-26M18,-6V-30M22,-9Q27,-17 23,-26" stroke="#7a4bc0" stroke-width="2" fill="none"/>
  <circle cx="-2" cy="-44" r="3" fill="#fff" opacity=".8"/><circle cx="3" cy="-52" r="2" fill="#fff" opacity=".8"/>`;

const pier = `
  <path d="M-26,3V-18M-8,3V-18M10,3V-18M28,3V-18" stroke="#5d3a4a" stroke-width="4"/><path d="M-34,-22H34V-16H-34Z" fill="#a8684a"/>
  <path d="M-20,-22V-42H12V-22Z" fill="#fffaf0"/><path d="M-25,-41L-4,-56L17,-41Z" fill="#e2333f"/><path d="M-13,-36H-3V-28H-13ZM1,-36H8V-22H1Z" fill="#ffc65c"/>
  <path d="M26,-22V-44" stroke="#5d3a4a" stroke-width="2.5"/><circle cx="26" cy="-46" r="4" fill="#ffd35c"/>`;

// ---------------- Lost Jungle ----------------
const hut = `
  <path d="M-20,3V-14M20,3V-14M-7,3V-14M7,3V-14" stroke="#6b4a2f" stroke-width="3.5"/><path d="M-26,-17H26V-12H-26Z" fill="#8a5f34"/>
  <path d="M-19,-17V-34H19V-17Z" fill="#c49a5c"/><path d="M-5,-17V-30H5V-17Z" fill="#4a2d1e"/>
  <path d="M-32,-31L0,-58L32,-31L22,-34L12,-30L0,-34L-12,-30L-22,-34Z" fill="#e0bc62"/><path d="M0,-58L32,-31L22,-34L12,-30L0,-34Z" fill="#bd9440"/>`;

const bigFlower = `
  <path d="M0,3Q3,-14 0,-28" stroke="#3f8f4a" stroke-width="4" fill="none"/><path d="M0,-4Q-22,-22 -28,-6Q-16,2 0,-1ZM0,-8Q20,-24 27,-10Q16,-1 0,-4Z" fill="#3f9f52"/>
  <path d="M0,-34Q-24,-36 -20,-50Q-8,-54 0,-38Q6,-58 20,-51Q24,-38 2,-34Q22,-30 14,-20Q4,-16 0,-30Q-6,-14 -16,-20Q-22,-30 0,-34Z" fill="#ff5d8f"/><circle cy="-35" r="6" fill="#ffc93c"/>`;

const totem = `
  <path d="M-12,3V-52H12V3Z" fill="#a8784a"/><path d="M4,3V-52H12V3Z" fill="#85592f"/><path d="M-12,-19H12V-15H-12ZM-12,-37H12V-33H-12Z" fill="#6b4426"/>
  <path d="M-12,-30L-30,-38L-27,-24L-12,-22ZM12,-30L30,-38L27,-24L12,-22Z" fill="#2fa08a"/>
  <circle cx="-5" cy="-45" r="3" fill="#fffaf0"/><circle cx="5" cy="-45" r="3" fill="#fffaf0"/><path d="M-5,-40H5L0,-36Z" fill="#ffc93c"/><circle cx="-5" cy="-28" r="2.6" fill="#1a2433"/><circle cx="5" cy="-28" r="2.6" fill="#1a2433"/><path d="M-7,-10H7V-5H-7Z" fill="#e2333f"/>`;

const ruin = `
  <path d="M-32,3V-4H32V3Z" fill="#a89a6c"/><path d="M-26,-4V-40H-15V-4ZM-4,-4V-24L2,-28L7,-23V-4ZM17,-4V-46H28V-4Z" fill="#cfc18c"/><path d="M-19,-4V-40H-15V-4ZM24,-4V-46H28V-4ZM4,-4V-26L7,-23V-4Z" fill="#a89a6c"/>
  <path d="M-30,-40H-11V-46H-30ZM13,-46H32V-52H13Z" fill="#dccf9c"/><path d="M-28,-40Q-32,-24 -27,-14M30,-46Q34,-30 28,-20M-22,-46Q-10,-54 -8,-44" stroke="#3f8f4a" stroke-width="4" fill="none" stroke-linecap="round"/>`;

// ---------------- Spooky Hollow ----------------
const pumpkin = `
  <path d="M-34,3Q0,-6 34,3Q0,9 -34,3Z" fill="#4a7a3a"/><path d="M0,-40Q2,-52 11,-52" stroke="#3f7a3a" stroke-width="5" fill="none" stroke-linecap="round"/>
  <path d="M0,2Q-30,4 -29,-18Q-28,-42 0,-39Q28,-42 29,-18Q30,4 0,2Z" fill="#f2812a"/><path d="M-10,1Q-20,-18 -9,-39M10,1Q20,-18 9,-39" stroke="#c9591a" stroke-width="2.6" fill="none"/>
  <path d="M-17,-21L-10,-30L-4,-21ZM4,-21L10,-30L17,-21ZM-18,-14L-11,-11L-7,-15L-2,-10L3,-15L8,-10L12,-14L18,-14Q12,-3 0,-3Q-12,-3 -18,-14Z" fill="#ffe37a"/>`;

const tombstones = `
  <path d="M-36,3Q0,-7 36,3Q0,9 -36,3Z" fill="#2c3357"/><path d="M-24,1V-28A11,11 0 0 1 -2,-28V1Z" fill="#aeb9d6"/><path d="M-8,1V-37A11,11 0 0 1 -2,-28V1Z" fill="#7c88ad"/>
  <path d="M-19,-26H-9M-14,-31V-18" stroke="#5a668f" stroke-width="2.6"/><path d="M6,1L9,-22L19,-26L28,-19L26,1Z" fill="#94a1c4"/><path d="M11,-14H23M11,-9H21" stroke="#5a668f" stroke-width="2"/>`;

const lantern = `
  <path d="M-14,3V-50Q-14,-56 -8,-56H10" stroke="#1f1740" stroke-width="4" fill="none"/><path d="M12,-56V-48" stroke="#1f1740" stroke-width="2"/>
  <circle cx="12" cy="-36" r="19" fill="#ffd35c" opacity=".25"/><path d="M4,-46H20L22,-28H2Z" fill="#ffd35c"/><path d="M3,-49H21V-45H3ZM1,-28H23V-24H1Z" fill="#1f1740"/><path d="M12,-46V-28" stroke="#1f1740" stroke-width="2"/>
  <path d="M-24,3Q-14,-4 -4,3Z" fill="#1f1740"/>`;

const cauldron = `
  <path d="M-20,2L-14,-6M20,2L14,-6" stroke="#1b1730" stroke-width="5" stroke-linecap="round"/><path d="M-25,-28Q-32,2 0,1Q32,2 25,-28Z" fill="#2b2545"/><path d="M-20,-20Q-22,-6 -10,-3" stroke="#5a4f86" stroke-width="3" fill="none" stroke-linecap="round"/>
  <ellipse cy="-29" rx="28" ry="7" fill="#1b1730"/><ellipse cy="-30" rx="22" ry="4.6" fill="#8aff6e"/><circle cx="-9" cy="-36" r="5" fill="#a8ff8a"/><circle cx="6" cy="-41" r="3.6" fill="#a8ff8a"/><circle cx="11" cy="-33" r="4" fill="#8aff6e"/><circle cx="-3" cy="-49" r="2.6" fill="#a8ff8a"/>`;

// ---------------- Deep Space ----------------
const rocket = `
  <path d="M-34,3H34" stroke="#3a3560" stroke-width="5" stroke-linecap="round"/><path d="M-11,-8L-22,2V-14L-11,-24ZM11,-8L22,2V-14L11,-24Z" fill="#e2333f"/>
  <path d="M-12,-6V-34Q-11,-50 0,-60Q11,-50 12,-34V-6Z" fill="#fffaf0"/><path d="M3,-6V-57Q11,-48 12,-34V-6Z" fill="#d5dcea"/><path d="M-9,-46Q-5,-55 0,-60Q5,-55 9,-46Z" fill="#e2333f"/>
  <circle cy="-33" r="5.5" fill="#3a8fe0"/><circle cx="-1.6" cy="-34.6" r="1.8" fill="#bfe4ff"/><path d="M-8,-6H8L5,0H-5Z" fill="#6a7690"/>`;

const dish = `
  <path d="M-14,3L0,-20L14,3M-8,-6H8" stroke="#8a96b8" stroke-width="3.6" fill="none"/><path d="M-26,-46Q-22,-14 12,-16Z" fill="#e6ebf5"/><path d="M-26,-46Q-12,-22 12,-16Q-16,-24 -26,-46Z" fill="#b0bbd4"/>
  <path d="M-8,-30L10,-46" stroke="#8a96b8" stroke-width="2.6"/><circle cx="11" cy="-47" r="4" fill="#ff5d8f"/><path d="M19,-52Q23,-45 19,-39M25,-56Q31,-46 25,-35" stroke="#ffc93c" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;

const asteroid = `
  <path d="M-24,-24L-13,-42L8,-46L25,-33L27,-13L12,-2L-14,-4Z" fill="#a59bb8"/><path d="M8,-46L25,-33L27,-13L12,-2L6,-20Z" fill="#7a7094"/>
  <ellipse cx="-8" cy="-29" rx="7" ry="5" fill="#8a7fa3"/><ellipse cx="3" cy="-12" rx="5" ry="3.6" fill="#8a7fa3"/><circle cx="-14" cy="-15" r="3" fill="#8a7fa3"/>
  <path d="M-33,-44L-30,-48L-26,-45L-29,-41ZM30,-50L34,-53L36,-49Z" fill="#a59bb8"/>`;

const dome = `
  <path d="M-34,3V-3H34V3Z" fill="#8a96b8"/><path d="M-28,-3A28,30 0 0 1 28,-3Z" fill="#7fe8ff" opacity=".55"/><path d="M-20,-8Q-18,-24 -6,-29" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M-10,-3V-14M10,-3V-20" stroke="#6b4a2f" stroke-width="2.6"/><circle cx="-10" cy="-17" r="6.5" fill="#5fc45e"/><path d="M2,-18L10,-32L18,-18Z" fill="#3f9f52"/><path d="M-28,-3A28,30 0 0 1 28,-3M0,-33V-3" stroke="#c4cee0" stroke-width="2" fill="none"/>`;

// By world
export const MAP_PROPS = {
  meadow: [windmill, pond2, hay],
  canyon: [waterTower, mineCart, arch, oasis],
  winter: [cabin, pond, snowman, iceSpikes],
  beach: [sandcastle, parasol],
  lagoon: [sailboat, reef],
  pier: [pier, sailboat],
  river: [hut, bigFlower],
  treetops: [bigFlower, totem],
  temple: [ruin, totem],
  pumpkins: [pumpkin, lantern],
  graveyard: [tombstones, lantern],
  manor: [cauldron, tombstones, pumpkin],
  launchpad: [rocket, dish],
  asteroids: [asteroid, dome],
  farside: [dome, asteroid, dish],
};
