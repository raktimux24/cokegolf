import { CELEBRATIONS, SKINS, TRAILS } from '../shared/looks.js';
import { lookIcon } from './icons.js';
import { progress } from '../progress.js';
import { mapById } from '../worlds.js';
import { LookStage } from './look-stage.js';

const SECTIONS = [
  { part: 'skin', title: 'Ball', options: SKINS },
  { part: 'trail', title: 'Trail', options: TRAILS },
  { part: 'celebration', title: 'When it drops in', options: CELEBRATIONS },
];

const LOCK =
  '<svg class="look-lock" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="3" d="M7.5 11V8a4.500 4.500 0 0 1 9 0v3"/><rect x="4.500" y="10.500" width="15" height="11" rx="2.500" fill="currentColor"/></svg>';

// The screen where a player picks their look. It opens from the title screen only, so a round has one
// look from start to finish
export class LookPicker {
  constructor({ scene, camera, looks, celebrations }) {
    this.camera = camera;
    this.looks = looks;
    this.celebrations = celebrations;
    this.stage = new LookStage(scene);
    this.isOpen = false;

    this.overlay = this.build();
    document.body.appendChild(this.overlay);
    this.panel = this.overlay.querySelector('.looks-panel');
    this.locked = this.overlay.querySelector('.looks-locked');
    this.title = document.getElementById('title-overlay');
    this.button = document.getElementById('btn-looks');
    this.button.addEventListener('click', () => this.open());
    this.overlay.querySelector('.looks-done').addEventListener('click', () => this.close());

    // Before the game's own keys, which would open the leaderboard or leave the title screen
    window.addEventListener(
      'keydown',
      (e) => {
        if (!this.isOpen) return;
        e.stopPropagation();
        if (e.code === 'Escape') this.close();
      },
      true
    );
    this.showPicked();
  }

  build() {
    const overlay = document.createElement('div');
    overlay.id = 'looks-overlay';
    overlay.className = 'overlay looks-overlay hidden';
    overlay.innerHTML = `
      <div class="looks-panel" role="dialog" aria-labelledby="looks-title">
        <div class="looks-scroll">
          <h2 id="looks-title" class="looks-title">Your look</h2>
          <p class="looks-sub">Friends see it when they race your ghost. It never changes how the ball plays.</p>
          ${SECTIONS.map(
            ({ part, title, options }) => `
              <h3 class="looks-heading">${title}</h3>
              <div class="looks-grid" data-count="${options.length}">
                ${options
                  .map(
                    ({ id, name, map }) => `
                      <button type="button" class="look-option" data-part="${part}" data-id="${id}" ${map ? `data-map="${map}"` : ''}>
                        ${lookIcon(id)}<span>${name}</span>${map ? LOCK : ''}
                      </button>`
                  )
                  .join('')}
              </div>`
          ).join('')}
        </div>
        <p class="looks-locked hidden" role="status"></p>
        <div class="looks-footer"><button type="button" class="primary-btn looks-done">Done</button></div>
      </div>`;
    overlay.querySelectorAll('.look-option').forEach((option) =>
      option.addEventListener('click', () => this.pick(option.dataset.part, option.dataset.id))
    );
    return overlay;
  }

  // A prize that isn't won yet can be looked at, but it isn't worn
  pick(part, id) {
    const { options } = SECTIONS.find((s) => s.part === part);
    const option = options.find((o) => o.id === id);
    const won = progress.hasWon(option);
    this.locked.classList.toggle('hidden', won);
    if (!won) {
      const { starCount, starTotal } = progress.maps.get(option.map);
      this.locked.textContent = `${option.name}: win all ${starTotal} stars on ${mapById(option.map).name}. You have ${starCount}.`;
      this.stage.show({ ...this.looks.look, [part]: id });
      return;
    }
    this.looks.change({ [part]: id });
    this.showPicked();
    if (part === 'celebration') this.celebrations.play(id, this.stage.cup);
    else this.stage.show(this.looks.look);
  }

  showPicked() {
    const { look } = this.looks;
    this.overlay.querySelectorAll('[data-map]').forEach((option) => {
      const locked = !progress.hasWon({ map: option.dataset.map });
      option.classList.toggle('locked', locked);
      option.setAttribute('aria-label', `${option.textContent.trim()}${locked ? `, locked. Prize for ${mapById(option.dataset.map).name}` : ''}`);
    });
    this.overlay.querySelectorAll('.look-option').forEach((option) => {
      option.setAttribute('aria-pressed', String(look[option.dataset.part] === option.dataset.id));
    });
    const names = SECTIONS.map(({ part, options }) => options.find((o) => o.id === look[part]).name);
    this.button.querySelector('.looks-btn-icon').innerHTML = lookIcon(look.skin);
    this.button.querySelector('.looks-btn-names').textContent = names
      .filter((name, i) => !(i === 1 && look.trail === 'none'))
      .join(' · ');
  }

  open() {
    this.isOpen = true;
    this.title.classList.add('hidden');
    this.overlay.classList.remove('hidden');
    this.locked.classList.add('hidden');
    this.showPicked(); // A map may have been completed since
    this.stage.show(this.looks.look);
    this.overlay.querySelector('.looks-scroll').scrollTop = 0;
    this.overlay.querySelector('.looks-done').focus({ preventScroll: true });
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.overlay.classList.add('hidden');
    this.title.classList.remove('hidden');
    this.stage.hide();
    this.celebrations.clear();
    this.camera.clearViewOffset();
    this.button.focus({ preventScroll: true });
  }

  // Slides the picture so the little green sits in the part of the screen the panel leaves free
  update(dt, elapsed) {
    this.stage.update(dt, elapsed, this.camera);
    const w = window.innerWidth;
    const h = window.innerHeight;
    const panel = this.panel.getBoundingClientRect();
    const beside = panel.left > 40;
    const freeX = beside ? panel.left / 2 : w / 2;
    const freeY = beside ? h / 2 : panel.top / 2;
    this.camera.setViewOffset(w, h, w / 2 - freeX, h / 2 - freeY, w, h);
  }
}
