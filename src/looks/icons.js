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
