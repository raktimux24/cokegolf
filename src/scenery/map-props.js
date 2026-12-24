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

export const MAP_PROPS = {
  winter: [cabin, pond, snowman, iceSpikes],
};
