import * as THREE from 'three';
import { BALL_RADIUS } from './holes.js';
import { makeNameplate } from './ghosts.js';
import {
  createClub,
  fetchMyClubs,
  getDailyStreak,
  getStoredClubCode,
  getStoredNickname,
  joinClub,
  leaveClub,
  saveStoredClubCode,
} from './api.js';
import { progress } from './progress.js';
import { MAPS } from './worlds.js';
import { myRecordIds, secretKey } from './records.js';
import { playerStats } from './stats.js';
import { PARTY_PALETTE } from './party.js';
import { lookIcon } from './looks/icons.js';
import { copyText, shareText } from './share.js';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ---------------- Player Stats & Profile Modal ----------------
export class StatsModal {
  constructor({ looks }) {
    this.looks = looks;
    this.overlay = document.getElementById('stats-overlay');
    this.title = document.getElementById('stats-title');
    this.icon = document.getElementById('stats-ball-icon');
    this.grid = document.getElementById('stats-grid');
    this.maps = document.getElementById('stats-maps');

    document.getElementById('btn-stats')?.addEventListener('click', () => this.open());
    document.getElementById('btn-stats-close')?.addEventListener('click', () => this.close());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') this.close();
    });
  }

  open() {
    const s = playerStats.read();
    const handle = getStoredNickname() || 'Unclaimed Golfer';
    const streak = getDailyStreak().count;
    const totalStarsPossible = [...progress.maps.values()].reduce((sum, m) => sum + m.starTotal, 0);
    const recordsCount = myRecordIds().length;

    this.title.textContent = handle;
    this.icon.innerHTML = lookIcon(this.looks.look.skin);
    const tiles = [
      [`${progress.allStars}/${totalStarsPossible}`, 'Map Stars'],
      [String(s.holesInOne), 'Holes-in-One'],
      [String(s.birdies + s.eagles), 'Birdies & Eagles'],
      [String(recordsCount), 'Map Records'],
      [`${streak}d`, 'Daily Streak'],
      [s.bestChampionshipPts ? s.bestChampionshipPts.toLocaleString() : '—', 'Best 15-Hole'],
    ];
    this.grid.innerHTML = tiles
      .map(
        ([val, lbl]) =>
          `<div class="stat-tile"><span class="stat-tile-val">${escapeHtml(val)}</span><span class="stat-tile-lbl">${escapeHtml(lbl)}</span></div>`
      )
      .join('');

    this.maps.innerHTML = MAPS.map((m) => {
      const mp = progress.maps.get(m.id);
      const stars = mp ? mp.starCount : 0;
      const total = mp ? mp.starTotal : 45;
      const badge = mp?.isComplete ? '★ Complete' : `${stars} / ${total} ★`;
      return `<div class="stats-map-row"><span>${escapeHtml(m.name)}</span><span>${badge}</span></div>`;
    }).join('');

    this.overlay.classList.remove('hidden');
  }

  close() {
    this.overlay?.classList.add('hidden');
  }
}

// ---------------- Pass & Play Setup, Podium & 3D Resting Markers ----------------
export class PartyUI {
  constructor({ onStartParty, onNextHole, onHome }) {
    this.cb = { onStartParty, onNextHole, onHome };
    this.count = 2;
    this.setupOverlay = document.getElementById('party-overlay');
    this.playersList = document.getElementById('party-players-list');
    this.courseSelect = document.getElementById('party-course-select');
    this.scoreOverlay = document.getElementById('party-score-overlay');
    this.scoreBrand = document.getElementById('party-score-brand');
    this.scoreTitle = document.getElementById('party-score-title');
    this.standingsList = document.getElementById('party-standings');
    this.nextBtn = document.getElementById('btn-party-next');
    this.hudPill = document.getElementById('hud-party-pill');
    this.hudDot = document.getElementById('hud-party-dot');
    this.hudName = document.getElementById('hud-party-name');

    document.getElementById('btn-party')?.addEventListener('click', () => this.openSetup());
    document.getElementById('btn-party-cancel')?.addEventListener('click', () => this.closeSetup());
    document.getElementById('btn-party-start')?.addEventListener('click', () => this.submitSetup());
    document.getElementById('btn-party-home')?.addEventListener('click', () => {
      this.closeScore();
      this.cb.onHome();
    });
    this.nextBtn?.addEventListener('click', () => {
      this.closeScore();
      this.cb.onNextHole();
    });

    this.setupOverlay?.querySelectorAll('.party-count-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.count = Number(btn.dataset.count) || 2;
        this.setupOverlay.querySelectorAll('.party-count-btn').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
        this.renderInputs();
      });
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') this.closeSetup();
    });
  }

  openSetup() {
    this.renderInputs();
    this.setupOverlay.classList.remove('hidden');
  }

  closeSetup() {
    this.setupOverlay?.classList.add('hidden');
  }

  closeScore() {
    this.scoreOverlay?.classList.add('hidden');
  }

  renderInputs() {
    const existing = [...this.playersList.querySelectorAll('input')].map((el) => el.value);
    const own = getStoredNickname();
    this.playersList.innerHTML = Array.from({ length: this.count }, (_, i) => {
      const palette = PARTY_PALETTE[i % PARTY_PALETTE.length];
      const val = existing[i] ?? (i === 0 && own ? own : `Player ${i + 1}`);
      return `<div class="party-player-row">
        <span class="party-dot" style="background:${palette.css}"></span>
        <input class="handle-input" type="text" maxlength="12" value="${escapeHtml(val)}" placeholder="Player ${i + 1}" spellcheck="false" />
      </div>`;
    }).join('');
  }

  submitSetup() {
    const names = [...this.playersList.querySelectorAll('input')].map(
      (el, i) => el.value.trim().slice(0, 12) || `Player ${i + 1}`
    );
    const course = this.courseSelect.value || 'daily';
    this.closeSetup();
    this.cb.onStartParty({ names, course });
  }

  showTurnHud(player) {
    if (!player) {
      this.hudPill?.classList.add('hidden');
      return;
    }
    this.hudPill?.classList.remove('hidden');
    this.hudDot.style.background = player.color.css;
    this.hudName.textContent = `${player.name}'s Turn`;
  }

  showStandings({ holeLabel, standings, isFinal }) {
    this.scoreBrand.textContent = isFinal ? 'FINAL PODIUM' : 'HOLE STANDINGS';
    this.scoreTitle.textContent = isFinal
      ? `🏆 ${standings[0]?.name || 'Winner'} Wins!`
      : `${holeLabel} Complete`;
    this.nextBtn.textContent = isFinal ? 'Play Again' : 'Next Hole';
    this.standingsList.innerHTML = standings
      .map((s, idx) => {
        const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`;
        return `<li class="party-standing-row${idx === 0 ? ' leader' : ''}">
          <span class="party-standing-left">
            <span>${medal}</span>
            <span class="party-dot" style="background:${s.color.css}"></span>
            <span>${escapeHtml(s.name)}</span>
          </span>
          <span class="party-standing-score">${s.totalStrokes} strokes</span>
        </li>`;
      })
      .join('');
    this.scoreOverlay.classList.remove('hidden');
  }
}

// Translucent non-blocking resting markers for waiting Pass & Play friends
export class PartyMarkers {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.geo = new THREE.IcosahedronGeometry(BALL_RADIUS * 0.96, 2);
  }

  clear() {
    while (this.group.children.length > 0) {
      const child = this.group.children.pop();
      child.traverse((o) => {
        if (o.isSprite) {
          o.material.map?.dispose();
          o.material.dispose();
        } else if (o.isMesh) {
          o.material?.dispose();
        }
      });
    }
  }

  sync(markers, hole) {
    this.clear();
    if (!markers || !hole) return;
    for (const m of markers) {
      const y = hole.surfaceAt(m.pos.x, m.pos.z).height + BALL_RADIUS;
      const actor = new THREE.Group();
      actor.position.set(m.pos.x, y, m.pos.z);

      const mat = new THREE.MeshStandardMaterial({
        color: m.color.hex,
        emissive: m.color.hex,
        emissiveIntensity: 0.3,
        transparent: true,
        opacity: 0.62,
        roughness: 0.3,
        depthWrite: false,
      });
      actor.add(new THREE.Mesh(this.geo, mat));

      const label = makeNameplate(m.name, m.color.badgeBg, m.color.badgeText);
      label.position.set(0, 0.36, 0);
      actor.add(label);
      this.group.add(actor);
    }
  }
}

// ---------------- Private Friend Clubs (Leaderboard Toggle & Invite) ----------------
export class ClubController {
  constructor({ onScopeChange, toast, isTouchDevice }) {
    this.cb = { onScopeChange, toast };
    this.isTouchDevice = isTouchDevice;
    this.scope = 'global'; // 'global' | 'club'
    this.club = null; // { code, name, members }
    this.bar = document.getElementById('lb-club-bar');
    this.btnGlobal = document.getElementById('btn-scope-global');
    this.btnClub = document.getElementById('btn-scope-club');
    this.activeWrap = document.getElementById('lb-club-active');
    this.badge = document.getElementById('lb-club-badge');
    this.setupWrap = document.getElementById('lb-club-setup');
    this.codeInput = document.getElementById('input-club-code');
    this.nameInput = document.getElementById('input-club-name');
    this.errorEl = document.getElementById('lb-club-error');

    this.btnGlobal?.addEventListener('click', () => this.setScope('global'));
    this.btnClub?.addEventListener('click', () => this.setScope('club'));

    document.getElementById('form-join-club')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      await this.join(this.codeInput.value);
    });
    document.getElementById('form-create-club')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      await this.create(this.nameInput.value);
    });
    document.getElementById('btn-club-invite')?.addEventListener('click', () => this.shareInvite());
    document.getElementById('btn-club-leave')?.addEventListener('click', () => this.leave());

    this.hydrate();
  }

  get activeCode() {
    return this.scope === 'club' && this.club ? this.club.code : '';
  }

  setVisible(visible) {
    this.bar?.classList.toggle('hidden', !visible);
    if (!visible) this.setupWrap?.classList.add('hidden');
    else this.render();
  }

  setScope(next) {
    this.scope = next === 'club' ? 'club' : 'global';
    this.errorEl.textContent = '';
    this.render();
    if (this.scope === 'global' || this.club) {
      this.cb.onScopeChange(this.activeCode);
    }
  }

  render() {
    this.btnGlobal?.classList.toggle('active', this.scope === 'global');
    this.btnClub?.classList.toggle('active', this.scope === 'club');
    if (this.club) {
      this.btnClub.textContent = this.club.name;
      this.badge.textContent = `${this.club.code} · ${this.club.members} ${this.club.members === 1 ? 'player' : 'players'}`;
      this.activeWrap.classList.toggle('hidden', this.scope !== 'club');
      this.setupWrap.classList.add('hidden');
    } else {
      this.btnClub.textContent = 'My Club';
      this.activeWrap.classList.add('hidden');
      this.setupWrap.classList.toggle('hidden', this.scope !== 'club');
    }
  }

  async hydrate() {
    const clubs = await fetchMyClubs(secretKey());
    const stored = getStoredClubCode();
    this.club = clubs.find((c) => c.code === stored) || clubs[0] || null;
    if (this.club) saveStoredClubCode(this.club.code);
    this.render();
  }

  async checkInviteParam() {
    const url = new URL(window.location.href);
    const code = (url.searchParams.get('club') || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) return;
    url.searchParams.delete('club');
    window.history.replaceState({}, '', url.pathname + url.search);
    const res = await joinClub(code, secretKey());
    if (res.ok && res.club) {
      this.club = res.club;
      saveStoredClubCode(res.club.code);
      this.scope = 'club';
      this.render();
      this.cb.toast(`Joined club ${res.club.name} (${res.club.code})!`);
    } else {
      this.cb.toast(res.error || 'Could not join that club');
    }
  }

  async join(rawCode) {
    this.errorEl.textContent = '';
    const res = await joinClub(rawCode, secretKey());
    if (!res.ok) {
      this.errorEl.textContent = res.error;
      return;
    }
    this.club = res.club;
    saveStoredClubCode(res.club.code);
    this.codeInput.value = '';
    this.scope = 'club';
    this.render();
    this.cb.toast(`Joined ${res.club.name}!`);
    this.cb.onScopeChange(this.activeCode);
  }

  async create(rawName) {
    this.errorEl.textContent = '';
    const res = await createClub(rawName, secretKey());
    if (!res.ok) {
      this.errorEl.textContent = res.error;
      return;
    }
    this.club = res.club;
    saveStoredClubCode(res.club.code);
    this.nameInput.value = '';
    this.scope = 'club';
    this.render();
    this.cb.toast(`Created club ${res.club.name} (${res.club.code})!`);
    this.cb.onScopeChange(this.activeCode);
  }

  async leave() {
    if (!this.club) return;
    const code = this.club.code;
    await leaveClub(code, secretKey());
    this.club = null;
    saveStoredClubCode('');
    this.scope = 'global';
    this.render();
    this.cb.toast('Left club');
    this.cb.onScopeChange('');
  }

  async shareInvite() {
    if (!this.club) return;
    const link = `${window.location.origin}/?club=${this.club.code}`;
    const text = `Join my Beat My Putt club "${this.club.name}" (code ${this.club.code}): ${link}`;
    const result = this.isTouchDevice ? await shareText(text, true) : (await copyText(link)) ? 'copied' : 'failed';
    if (result === 'copied') this.cb.toast(`Club invite copied (${this.club.code})!`);
    else if (result === 'failed') this.cb.toast(`Club code: ${this.club.code}`);
  }
}
