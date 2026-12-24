import { MAP_HOLE_DEFS } from './shared/course-data.js';
import { worldOf } from './worlds.js';

// A shortcut for looking over new holes, on the page's address with ?tryout at the end: every map hole
// as a button on the title card, open from the start
export const isTryout = new URLSearchParams(window.location.search).has('tryout');

export function showTryout(onPick) {
  const box = document.createElement('div');
  box.className = 'tryout';
  const heading = document.createElement('strong');
  heading.textContent = 'Try the new holes';
  box.append(heading);
  for (const hole of MAP_HOLE_DEFS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.hole = hole.id;
    const name = document.createElement('span');
    name.textContent = hole.name;
    const place = document.createElement('small');
    place.textContent = `${worldOf(hole.spot).name}, spot ${hole.spot}`;
    btn.append(name, place);
    btn.addEventListener('click', () => onPick(hole.id));
    box.append(btn);
  }
  document.querySelector('.mode-grid').before(box);
}
