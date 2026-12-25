import { MAPS } from './worlds.js';
import { progress } from './progress.js';
import { prizesOf } from './shared/looks.js';
import { lookIcon } from './looks/icons.js';
import { MAP_ANIMALS } from './scenery/map-animals.js';
import { MAP_PROPS } from './scenery/map-props.js';
import { RIDGES } from './scenery/map-land.js';

const WIDE = 360;
const HIGH = 150;

// The Mountain's own peaks. The other maps bring their land with them
const peak = ({ x, y, rise, wide, color, palette }) =>
  `<path d="M${x - wide},${y + 1}L${x},${y - rise * 1.3}L${x + wide},${y + 1}Z" fill="${color}"/>` +
  `<path d="M${x - wide},${y + 1}L${x},${y - rise * 1.3}L${x + wide * 0.12},${y + 1}Z" fill="url(#map-lit-${palette.id})"/>`;

// A view across the three stretches of a map, the last one furthest away
function pictureMarkup({ id, worlds }) {
  const [top, mid, horizon] = worlds.at(-1).map.sky;
  const rows = [
    { y: 92, rise: 46, color: 'far', at: [40, 160, 290] },
    { y: 116, rise: 34, color: 'far', at: [-10, 105, 235, 350] },
    { y: 140, rise: 22, color: 'near', at: [30, 180, 320] },
  ];
  let defs = `<linearGradient id="card-sky-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset=".6" stop-color="${mid}"/><stop offset="1" stop-color="${horizon}"/></linearGradient>`;
  let land = '';
  rows.forEach(({ y, rise, color, at }, i) => {
    const { map } = worlds[2 - i];
    const palette = { ...map, id: `card-${map.id}` }; // The open map has gradients with the plain names
    defs += `<linearGradient id="map-lit-${palette.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${map.lit}" stop-opacity=".35"/><stop offset="1" stop-color="${map.lit}" stop-opacity="0"/></linearGradient>`;
    const draw = RIDGES[map.ridge] || peak;
    land += at.map((x) => draw({ x, y, rise, wide: 78, color: map[color], palette })).join('');
    land += `<rect y="${y}" width="${WIDE}" height="${HIGH - y}" fill="${map[color]}"/>`;
  });
  const prop = MAP_PROPS[worlds[0].id][0];
  return (
    `<svg class="map-card-land" viewBox="0 0 ${WIDE} ${HIGH}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>${defs}</defs>` +
    `<rect width="${WIDE}" height="${HIGH}" fill="url(#card-sky-${id})"/><circle cx="296" cy="30" r="15" fill="#fffaf0"/>` +
    `${land}<g transform="translate(312,136) scale(.95)">${prop}</g></svg>`
  );
}

function animalMarkup(kind, name, style) {
  return `<div class="map-animal ${kind}" style="${style}"><svg viewBox="-40 -60 80 66" aria-hidden="true">${MAP_ANIMALS[name]}</svg></div>`;
}

// Animals out of the map's own stretches, so the Mountain shows a camel and a penguin too
function herdMarkup({ worlds }) {
  const walkers = worlds.map(({ walk }) => walk[0]);
  return (
    walkers
      .map((name, i) => animalMarkup('walk', name, `left:${14 + i * 24}%;top:${[140, 118, 138][i]}px;--go:${46 - i * 8}px;--time:${9 + i * 2}s;--from:${-i * 3}s`))
      .join('') + animalMarkup('fly', worlds[1].fly[0], 'top:52px;--go:560px;--time:17s;--from:-5s')
  );
}

// The five maps to choose from, with the stars won on each
export class MapPicker {
  constructor({ onPick, onClose }) {
    this.onPick = onPick;
    this.root = document.getElementById('map-picker');
    this.list = document.getElementById('map-cards');
    document.getElementById('btn-picker-close').addEventListener('click', onClose);
  }

  show() {
    this.list.innerHTML = '';
    this.list.append(...MAPS.map((map) => this.card(map)));
    this.root.classList.remove('hidden');
  }

  hide() {
    this.root.classList.add('hidden');
    this.list.innerHTML = ''; // Or the animals go on moving unseen
  }

  card(map) {
    const { starCount, starTotal, finishedCount, path, isComplete } = progress.maps.get(map.id);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `map-card${isComplete ? ' complete' : ''}`;
    card.style.setProperty('--sign', map.worlds[0].map.sign);
    card.innerHTML =
      `<span class="map-card-picture">${pictureMarkup(map)}${herdMarkup(map)}</span>` +
      '<span class="map-card-foot"><span class="map-card-text"><strong></strong><span></span></span>' +
      '<span class="map-card-stars"><i class="star on"></i><b></b></span></span>' +
      '<span class="map-card-bar"><i></i></span>' +
      `<span class="map-card-prize${isComplete ? ' won' : ''}">${prizesOf(map.id).map((prize) => lookIcon(prize.id)).join('')}<span></span></span>` +
      (isComplete ? '<span class="map-card-done">Complete</span>' : '');
    card.querySelector('.map-card-text strong').textContent = map.name;
    card.querySelector('.map-card-text span').textContent = `${finishedCount} of ${path.length} holes`;
    card.querySelector('.map-card-stars b').textContent = `${starCount} / ${starTotal}`;
    const [ball, trail] = prizesOf(map.id);
    card.querySelector('.map-card-prize span').textContent = isComplete
      ? `You won the ${ball.name} ball and ${trail.name} trail`
      : `Win all ${starTotal} for the ${ball.name} ball and ${trail.name} trail`;
    card.querySelector('.map-card-bar i').style.width = `${(starCount / starTotal) * 100}%`;
    card.setAttribute(
      'aria-label',
      `${map.name}, ${isComplete ? 'complete, ' : ''}${finishedCount} of ${path.length} holes finished, ${starCount} of ${starTotal} stars`
    );
    card.addEventListener('click', () => this.onPick(map.id));
    return card;
  }
}
