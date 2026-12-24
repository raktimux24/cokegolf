import { CELEBRATIONS, SKINS, TRAILS } from '../shared/looks.js';
import { lookIcon } from './icons.js';
import { LookStage } from './look-stage.js';

const SECTIONS = [
  { part: 'skin', title: 'Ball', options: SKINS },
  { part: 'trail', title: 'Trail', options: TRAILS },
  { part: 'celebration', title: 'When it drops in', options: CELEBRATIONS },
];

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
                    ({ id, name }) => `
                      <button type="button" class="look-option" data-part="${part}" data-id="${id}">
                        ${lookIcon(id)}<span>${name}</span>
                      </button>`
                  )
                  .join('')}
              </div>`
          ).join('')}
        </div>
        <div class="looks-footer"><button type="button" class="primary-btn looks-done">Done</button></div>
      </div>`;
    overlay.querySelectorAll('.look-option').forEach((option) =>
      option.addEventListener('click', () => this.pick(option.dataset.part, option.dataset.id))
    );
    return overlay;
  }

  pick(part, id) {
    this.looks.change({ [part]: id });
    this.showPicked();
    if (part === 'celebration') this.celebrations.play(id, this.stage.cup);
    else this.stage.show(this.looks.look);
  }

  showPicked() {
    const { look } = this.looks;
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
