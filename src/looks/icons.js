// Small pictures of each choice, drawn to match the 3D ones
const svg = (body) => `<svg viewBox="0 0 40 40" aria-hidden="true">${body}</svg>`;
const spark = (x, y, r, color) =>
  `<path fill="${color}" d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}z"/>`;
const ball = (fill, extra = '') => `<circle cx="20" cy="20" r="15" fill="${fill}"/>${extra}`;
const rays = (x, y, r, color) =>
  [0, 45, 90, 135, 180, 225, 270, 315]
    .map((a) => {
      const c = Math.cos((a * Math.PI) / 180);
      const s = Math.sin((a * Math.PI) / 180);
      return `<path stroke="${color}" stroke-width="2.4" stroke-linecap="round" d="M${(x + c * r * 0.4).toFixed(1)} ${(y + s * r * 0.4).toFixed(1)}L${(x + c * r).toFixed(1)} ${(y + s * r).toFixed(1)}"/>`;
    })
    .join('');
const clipBall = (id, inner) =>
  `<clipPath id="look-${id}-UID"><circle cx="20" cy="20" r="15"/></clipPath><g clip-path="url(#look-${id}-UID)">${inner}</g>`;
const outline = '<circle cx="20" cy="20" r="15" fill="none" stroke="#1a2433" stroke-opacity=".18" stroke-width="1.5"/>';

const flake = (x, y, r, color, width) =>
  `<g stroke="${color}" stroke-width="${width}" stroke-linecap="round" fill="none">${[0, 60, 120, 180, 240, 300]
    .map(
      (a) =>
        `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0V${-r}M${-r * 0.28} ${-r * 0.9}L0 ${-r * 0.6}L${r * 0.28} ${-r * 0.9}"/>`
    )
    .join('')}</g>`;

const DRAWINGS = {
  classic: svg(ball('#fff', `<path d="M8 11Q20 20 32 29" stroke="#f2600c" stroke-width="3.4" fill="none"/>${outline}`)),
  planet: svg(
    ball(
      '#2f5fd0',
      `${clipBall('planet', '<path fill="#ff8a5c" d="M6 14q7-5 11 0t-3 8-8 3zM22 18q7-6 13 0t-4 11-9-3z"/><path fill="#fff" d="M8 4h24v6q-12 5-24 0zM10 36h20v-4q-10-4-20 0z"/>')}${outline}`
    )
  ),
  donut: svg(
    `<path fill="#d99a4e" fill-rule="evenodd" d="M20 5a15 15 0 1 0 .1 0zM20 15.5a4.5 4.5 0 1 1-.1 0z"/>
     <path fill="#ff6fae" fill-rule="evenodd" d="M20 7a13 13 0 1 0 .1 0zM20 14.5a5.5 5.5 0 1 1-.1 0z"/>
     <g stroke-width="2.2" stroke-linecap="round"><path stroke="#fff" d="M12 13l2 1.5M27 27l1.5-2M17 30h2.4"/><path stroke="#ffd84a" d="M22 10l2 1M10 21v2M29.5 18l.5 2"/><path stroke="#4fd6ff" d="M27 12l1.5 1.500M13 26l1.5 1.500M23 30.500l2-.8"/></g>`
  ),
  orb: svg(
    `<radialGradient id="look-orb-UID"><stop offset=".3" stop-color="#5ff0ff" stop-opacity=".75"/><stop offset="1" stop-color="#5ff0ff" stop-opacity="0"/></radialGradient>
     <circle cx="20" cy="20" r="20" fill="url(#look-orb-UID)"/><circle cx="20" cy="20" r="11" fill="#22cdf0"/><circle cx="17" cy="17" r="5" fill="#d9ffff"/>`
  ),
  disco: svg(
    ball(
      '#aebbd3',
      `${clipBall('disco', '<path fill="#fff" d="M12 9h7v7h-7zM26 16h7v7h-7zM19 23h7v7h-7z"/><path fill="#ff9ad5" d="M5 16h7v7H5z"/><path fill="#8fe3ff" d="M19 9h7v7h-7z"/><path fill="#ffe08a" d="M12 23h7v7h-7z"/><path stroke="#5b6885" d="M5 9h30M5 16h30M5 23h30M5 30h30M12 4v32M19 4v32M26 4v32"/>')}${outline}`
    )
  ),
  beach: svg(
    ball(
      '#fff',
      `${clipBall('beach', '<path fill="#ff4d5e" d="M17 9Q9 13 6 30L0 34V0h14z"/><path fill="#ffc93c" d="M17 9Q30 8 38 18V0H14z"/><path fill="#2b8cff" d="M17 9Q28 18 27 40H12Q18 24 17 9z"/><circle cx="17" cy="9" r="3" fill="#fff" stroke="#1a2433" stroke-opacity=".18"/>')}${outline}`
    )
  ),
  snowball: svg(
    ball(
      '#eef7ff',
      `${clipBall('snowball', '<g fill="#a9d0ee"><ellipse cx="13" cy="15" rx="5" ry="3.500"/><ellipse cx="26" cy="21" rx="6" ry="4"/><ellipse cx="15" cy="28" rx="5" ry="3"/><ellipse cx="27" cy="10" rx="3.500" ry="2.500"/><ellipse cx="29" cy="31" rx="4" ry="2.500"/></g><g fill="#fff"><ellipse cx="12" cy="13.800" rx="4" ry="2.600"/><ellipse cx="25" cy="19.600" rx="5" ry="3"/><ellipse cx="14" cy="27" rx="4" ry="2.200"/></g>')}${outline}`
    )
  ),
  pearl: svg(
    `<linearGradient id="look-pearl-UID" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff4ea"/><stop offset=".35" stop-color="#ffc9da"/><stop offset=".65" stop-color="#dccfff"/><stop offset="1" stop-color="#a5e4ea"/></linearGradient>
     <circle cx="20" cy="20" r="15" fill="url(#look-pearl-UID)"/><ellipse cx="14.500" cy="13" rx="5" ry="3.400" fill="#fff" transform="rotate(-35 14.500 13)"/>${outline}`
  ),
  tiger: svg(
    ball(
      '#ff9a2e',
      `${clipBall('tiger', '<path fill="#2b1a12" d="M12 3q3 8 1 15-4-6-5-14zM19 2h5q-1 10-2 17-3-8-3-17zM28 4l4 3q-2 6-6 11 1-8 2-14zM11 37q1-7 4-12 2 7 1 13zM20 38q0-8 2-14 3 7 3 14zM30 35q-1-6 0-11 4 4 4 8z"/>')}${outline}`
    )
  ),
  pumpkin: svg(
    `<path fill="#4e7a2a" d="M18 8q0-4 4-5l1 2q-2 1-1.500 3z"/><g fill="#ff8a1c" stroke="#c95a08" stroke-width="1.400"><ellipse cx="11.500" cy="22" rx="7" ry="12"/><ellipse cx="28.500" cy="22" rx="7" ry="12"/><ellipse cx="20" cy="22" rx="8" ry="13.500"/></g>
     <path fill="#ffe96b" stroke="#5a2408" stroke-width="1" stroke-linejoin="round" d="M10.500 20l3.500-5.500 3.500 5.500zM22.500 20l3.500-5.500 3.500 5.500zM10 24l4 2 2-2 3 2.500h2l3-2.500 2 2 4-2q-3 8-10 8t-10-8z"/>`
  ),
  galaxy: svg(
    ball(
      '#1b1147',
      `${clipBall('galaxy', '<g fill="none" stroke-linecap="round"><path stroke="#6e78ff" stroke-width="9" stroke-opacity=".75" d="M4 29q10-3 15-9t17-9"/><path stroke="#ff5cbe" stroke-width="5" stroke-opacity=".85" d="M5 25q9-1 14-6t16-6"/><path stroke="#fff" stroke-width="1.600" stroke-opacity=".8" d="M9 25q7-2 11-6t12-6"/></g><g fill="#fff"><circle cx="13" cy="12" r="1.300"/><circle cx="20" cy="8.500" r=".9"/><circle cx="28" cy="25" r="1.400"/><circle cx="21" cy="30" r="1.100"/><circle cx="31" cy="20" r=".8"/></g>')}${outline}`
    )
  ),
  snowfall: svg(flake(20, 17, 12, '#38a8e8', 2.6) + flake(9, 32, 5, '#7cc8f2', 1.8) + flake(32, 32, 5.5, '#7cc8f2', 1.8)),
  splash: svg(
    '<path fill="#2fb4f0" d="M20 4q8 10 8 16a8 8 0 0 1-16 0q0-6 8-16z"/><path fill="#7fe0ff" d="M9 22q4 5 4 8.500a4 4 0 0 1-8 0Q5 27 9 22zM32 24q3.500 4.500 3.500 7.500a3.500 3.500 0 0 1-7 0q0-3 3.500-7.500z"/><path fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" d="M16 20.500q.5 3.500 3.500 4"/>'
  ),
  leaves: svg(
    '<path fill="#3f9b3a" d="M6 22Q8 6 27 5 27 23 11 24z"/><path fill="#8fd04a" d="M17 35q0-13 17-15-1 15-14 16z"/><g fill="none" stroke="#1f5a2a" stroke-width="1.500" stroke-linecap="round"><path d="M8 27Q14 15 23 9"/><path d="M15 38q5-9 14-13"/></g>'
  ),
  bats: svg(
    '<g fill="#4a2f7a"><path d="M20 9l1.600 2.300q.900-.3 1.800 0L25 9q.700 3 .300 5.200Q31 11 37 14q-3.500 2-4 6-3-1.500-5 .5-1.500 1.500-4 5.500-2.500-4-4-5.500-2-2-5-.5-.500-4-4-6 6-3 11.700.200Q19.300 12 20 9z"/><path d="M10 25l1 1.500h1.500l1-1.500.300 3.200q3.500-1.700 6.700 0-2 1.300-2.300 3.800-2-.8-3 .3-1 1-2.200 3.200-1.300-2.200-2.300-3.200-1-1-3-.3-.3-2.500-2.200-3.800 2.900-1.700 6.200 0z"/></g>'
  ),
  comet: svg(
    `<linearGradient id="look-comet-UID" x1="1" y1="0" x2="0" y2="1"><stop stop-color="#5aa8ff"/><stop offset="1" stop-color="#7a5cff" stop-opacity="0"/></linearGradient>
     <path fill="url(#look-comet-UID)" d="M22 7L2 36q2 2 4 2l27-20z"/><circle cx="28" cy="12" r="8" fill="#8fd6ff"/><circle cx="28" cy="12" r="4.500" fill="#fff"/>`
  ),
  none: svg('<circle cx="20" cy="20" r="9" fill="none" stroke="#5a687c" stroke-width="2.6"/><path d="M13.5 26.500l13-13" stroke="#5a687c" stroke-width="2.6"/>'),
  sparkles: svg(spark(24, 17, 12, '#f5a800') + spark(11, 27, 7, '#38a8ff') + spark(29, 32, 5, '#ffc93c')),
  fire: svg(
    '<path fill="#ff5a1f" d="M21 4q2 7 7 11t4 11q-1 10-12 10T8 26q0-6 5-10 1 4 3 4 5-6 5-16z"/><path fill="#ffc02e" d="M21 19q1 4 4 6t1 6q-2 4-6 4t-6-4q-1-4 3-6 1 2 2 1 2-3 2-7z"/>'
  ),
  rainbow: svg(
    '<g fill="none" stroke-width="3.6"><path stroke="#ff4d5e" d="M4 31a16 16 0 0 1 32 0"/><path stroke="#ff9a2e" d="M7.5 31a12.5 12.5 0 0 1 25 0"/><path stroke="#3ddc84" d="M11 31a9 9 0 0 1 18 0"/><path stroke="#38a8ff" d="M14.5 31a5.5 5.5 0 0 1 11 0"/></g>'
  ),
  confetti: svg(
    '<path fill="#f2600c" d="M7 9l7 2-2 5-7-2z"/><path fill="#2ec27e" d="M21 6l6 1-1 5-6-1z"/><path fill="#38a8ff" d="M30 16l5 4-4 4-5-4z"/><path fill="#ffc93c" d="M15 20l7 1-1 5-7-1z"/><path fill="#ff6fae" d="M6 27l6 3-3 5-5-4z"/><path fill="#9b6bff" d="M25 29l6 1-1 5-6-1z"/>'
  ),
  fireworks: svg(rays(15, 16, 12, '#ff5a1f') + rays(29, 28, 8, '#2b8cff') + rays(31, 9, 5, '#f5a800')),
  bubbles: svg(
    '<g fill="#8fdcff" fill-opacity=".3" stroke="#38a8ff" stroke-width="2"><circle cx="15" cy="24" r="10"/><circle cx="29" cy="13" r="6.5"/><circle cx="31" cy="30" r="4"/></g><g fill="#fff"><circle cx="11.5" cy="20" r="2.2"/><circle cx="26.8" cy="10.8" r="1.5"/></g>'
  ),
};

let drawn = 0;

// A copy hidden elsewhere on the page would break the others if they shared SVG ids, so each gets its own
export function lookIcon(id) {
  drawn += 1;
  return DRAWINGS[id].replaceAll('UID', String(drawn));
}
