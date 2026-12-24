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

const cow = `
  <path d="M-15,-6V2H-11V-6ZM-7,-6V2H-3V-6ZM7,-6V2H11V-6Z" fill="#3d3532"/>
  <path d="M-18,-21H13L15,-6H-17Z" fill="#fffaf0"/><path d="M-12,-21H-2L-5,-12H-12ZM5,-13L13,-15V-6H4Z" fill="#4a3f3a"/>
  <path d="M10,-27H23L25,-14H13Z" fill="#fffaf0"/><path d="M10,-27H16V-19H11Z" fill="#4a3f3a"/>
  <path d="M15,-18H26V-12H16Z" fill="#f3a7a0"/><path d="M8,-28L12,-24M25,-29L22,-26" stroke="#4a3f3a" stroke-width="3"/>
  <path d="M-18,-20L-23,-8" stroke="#4a3f3a" stroke-width="2"/>`;

const windmill = `
  <path d="M-11,2L-7,-34H7L11,2Z" fill="#fffaf0"/><path d="M1,2V-34H7L11,2Z" fill="#e6dccb"/>
  <path d="M-10,-6L-9,-14H9L10,-6Z" fill="#f2600c"/><path d="M-10,-34L0,-47L10,-34Z" fill="#f2600c"/>
  <path d="M-3,2V-6H3V2Z" fill="#74492c"/>
  <path d="M0,-34L-22,-50M0,-34L16,-56M0,-34L22,-18M0,-34L-16,-12" stroke="#8a5a34" stroke-width="2"/>
  <path d="M-8,-42L-24,-54L-27,-50L-11,-38ZM8,-42L20,-58L16,-61L4,-45ZM8,-26L24,-14L27,-18L11,-30ZM-8,-26L-20,-10L-16,-7L-4,-23Z" fill="#fffaf0"/>
  <circle cy="-34" r="3" fill="#c2482a"/>`;

export const MAP_PROPS = {
  meadow: [windmill, cow],
  canyon: [waterTower, mineCart, arch, oasis],
  winter: [cabin, pond, snowman, iceSpikes],
};
