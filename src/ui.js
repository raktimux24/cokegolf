import { HOLE_BY_ID, calculateHolePoints, starsFor } from './shared/course-data.js';
import { whatsAppLink } from './share.js';
import { getStoredNickname, sanitizeHandleClient } from './api.js';
import { HANDLE_MIN } from './shared/handles.js';
import { starRow } from './hole-map.js';
import { progress } from './progress.js';
import { MAPS } from './worlds.js';
import { recordText, secondsText } from './records.js';

export { calculateHolePoints };

function pointsClass(strokes, par) {
  const diff = strokes - par;
  if (strokes === 1 || diff < 0) return 'under';
  if (diff === 0) return 'even';
  return 'over';
}

function scoreCallout(strokes, par) {
  if (strokes === 1) return { label: 'HOLE IN ONE!', cls: 'under-par' };
  const diff = strokes - par;
  if (diff <= -2) return { label: 'EAGLE!', cls: 'under-par' };
  if (diff === -1) return { label: 'BIRDIE!', cls: 'under-par' };
  if (diff === 0) return { label: 'PAR!', cls: '' };
  if (diff === 1) return { label: 'BOGEY', cls: 'over-par' };
  if (diff === 2) return { label: 'DOUBLE BOGEY', cls: 'over-par' };
  return { label: `+${diff} OVER PAR`, cls: 'over-par' };
}

// Daily holes have no number of their own
function holeLabel(hole) {
  return hole.number ? `${hole.number}. ${hole.name}` : hole.name;
}

function strokesText(n) {
  return `${n} stroke${n === 1 ? '' : 's'}`;
}

function ordinal(n) {
  const tail = n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th';
  return `${n}${tail}`;
}

const HANDLE_CHECK_DELAY_MS = 450;

// With the same strokes on a map hole, the ball that rolled for less time wins
function ghostVerdict(rival, strokes, rivalStrokes, rollMs, rivalMs) {
  const gap = rivalStrokes - strokes;
  if (gap === 0 && rollMs && rivalMs && Math.round(rollMs) !== rivalMs) {
    const faster = rollMs < rivalMs;
    const by = secondsText(Math.abs(rivalMs - rollMs));
    return faster
      ? { text: `Same strokes, but ${by} faster than ${rival}!`, cls: 'won' }
      : { text: `Same strokes, but ${rival} was ${by} faster`, cls: 'lost' };
  }
  if (gap > 0) return { text: `You beat ${rival}'s ghost by ${strokesText(gap)}!`, cls: 'won' };
  if (gap < 0) return { text: `${rival}'s ghost won by ${strokesText(-gap)}`, cls: 'lost' };
  return { text: `You tied ${rival}'s ghost`, cls: 'tied' };
}

function starHint(stars, par) {
  if (stars === 3) return 'Three stars. Nothing left to win here!';
  if (stars === 2) return 'Beat par for 3 stars';
  return `Par ${par} gets you 2 stars`;
}

function courseRank(totalPoints, holeCount) {
  const avg = holeCount > 0 ? totalPoints / holeCount : 0;
  if (avg >= 300) return 'Alpine Legend';
  if (avg >= 240) return 'Summit Champion';
  if (avg >= 190) return 'Mountain Pro';
  if (avg >= 130) return 'Trail Blazer';
  return 'Alpine Explorer';
}

function formatCountdown(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${m}m left`;
}

function toParText(n) {
  return n === 0 ? 'par' : n > 0 ? `+${n}` : `−${-n}`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class GameUI {
  constructor(callbacks) {
    this.cb = callbacks;
    this.selectedMode = 'map';
    this.el = {
      hud: document.getElementById('hud'),
      bottomHud: document.getElementById('bottom-hud'),
      holeNum: document.getElementById('hud-hole-num'),
      modeBadge: document.getElementById('hud-mode-badge'),
      challengeHudPill: document.getElementById('hud-challenge-pill'),
      holeSelect: document.getElementById('hud-hole-select'),
      btnHoleMap: document.getElementById('btn-hole-map'),
      holeName: document.getElementById('hud-hole-name'),
      totalLabel: document.getElementById('hud-total-label'),
      par: document.getElementById('hud-par'),
      strokes: document.getElementById('hud-strokes'),
      total: document.getElementById('hud-total'),
      ghostLegend: document.getElementById('ghost-legend'),
      legendPrimary: document.getElementById('legend-primary'),
      legendPrimaryText: document.getElementById('legend-primary-text'),
      legendPb: document.getElementById('legend-pb'),
      legendPbText: document.getElementById('legend-pb-text'),
      powerPanel: document.getElementById('power-panel'),
      powerFill: document.getElementById('power-fill'),
      powerPercent: document.getElementById('power-percent'),
      toast: document.getElementById('toast'),
      cheer: document.getElementById('cheer'),
      titleOverlay: document.getElementById('title-overlay'),
      streakCount: document.getElementById('streak-count'),
      challengeBanner: document.getElementById('challenge-banner'),
      challengeBannerText: document.getElementById('challenge-banner-text'),
      handleRow: document.getElementById('handle-row'),
      handleHint: document.getElementById('handle-hint'),
      handleStanding: document.getElementById('handle-standing'),
      handleIdeas: document.getElementById('handle-ideas'),
      nicknameInput: document.getElementById('input-nickname'),
      btnModeMap: document.getElementById('btn-mode-map'),
      mapModeStars: document.getElementById('map-mode-stars'),
      mapModeDesc: document.getElementById('map-mode-desc'),
      btnModeChampionship: document.getElementById('btn-mode-championship'),
      btnModeDaily: document.getElementById('btn-mode-daily'),
      dailyResetTag: document.getElementById('daily-reset-tag'),
      dailyHolesPreview: document.getElementById('daily-holes-preview'),
      btnStartLabel: document.getElementById('btn-start-label'),
      completeOverlay: document.getElementById('hole-complete-overlay'),
      completeBadge: document.getElementById('complete-badge'),
      completeTitle: document.getElementById('complete-hole-title'),
      completeStars: document.getElementById('complete-stars'),
      completeStarHint: document.getElementById('complete-star-hint'),
      btnReplayHole: document.getElementById('btn-replay-hole'),
      completeStrokes: document.getElementById('complete-strokes'),
      completePar: document.getElementById('complete-par'),
      completeDiff: document.getElementById('complete-diff'),
      btnNextLabel: document.getElementById('btn-next-label'),
      completeRecords: document.getElementById('complete-records'),
      recordPlace: document.getElementById('record-place'),
      recordRows: document.getElementById('record-rows'),
      btnHoleRecords: document.getElementById('btn-hole-records'),
      completeLastLabel: document.getElementById('complete-last-label'),
      lbTitle: document.getElementById('lb-title'),
      lbHead: document.getElementById('lb-head'),
      lbTabs: document.getElementById('lb-tabs'),
      lbFooter: document.getElementById('lb-footer'),
      completeVerdict: document.getElementById('complete-verdict'),
      holeSharePrompt: document.getElementById('hole-share-prompt'),
      btnHoleWhatsApp: document.getElementById('btn-hole-whatsapp'),
      btnRoundWhatsApp: document.getElementById('btn-round-whatsapp'),
      btnRoundShare: document.getElementById('btn-share-challenge'),
      btnStart: document.getElementById('btn-start'),
      scorecardOverlay: document.getElementById('scorecard-overlay'),
      scorecardTitle: document.getElementById('scorecard-title'),
      scorecardBody: document.getElementById('scorecard-body'),
      scorecardRank: document.getElementById('scorecard-rank'),
      scorecardGlobalRank: document.getElementById('scorecard-global-rank'),
      scTotalPar: document.getElementById('sc-total-par'),
      scTotalStrokes: document.getElementById('sc-total-strokes'),
      scTotalDiff: document.getElementById('sc-total-diff'),
      leaderboardOverlay: document.getElementById('leaderboard-overlay'),
      btnLbChampionship: document.getElementById('btn-lb-championship'),
      btnLbDaily: document.getElementById('btn-lb-daily'),
      lbMeta: document.getElementById('lb-meta'),
      lbBody: document.getElementById('lb-body'),
      lbPlayLabel: document.getElementById('btn-lb-play-label'),
      confirmLeaveOverlay: document.getElementById('confirm-leave-overlay'),
      confirmLeaveDesc: document.getElementById('confirm-leave-desc'),
      playAgainLabel: document.getElementById('btn-play-again-label'),
      ghostNewsOverlay: document.getElementById('ghost-news-overlay'),
      ghostNewsTitle: document.getElementById('ghost-news-title'),
      ghostNewsText: document.getElementById('ghost-news-text'),
      ghostNewsMore: document.getElementById('ghost-news-more'),
      btnGhostNewsPlay: document.getElementById('btn-ghost-news-play'),
      iconSoundOn: document.getElementById('icon-sound-on'),
      iconSoundOff: document.getElementById('icon-sound-off'),
      btnOverview: document.getElementById('btn-overview'),
      btnResetBall: document.getElementById('btn-reset-ball'),
    };

    this.boardHole = null; // The hole whose list is open in the leaderboard, if any
    document.getElementById('btn-hole-records').addEventListener('click', () => this.cb.onOpenHoleBoard());
    this.activeLeaderboardMode = 'championship';
    this.toastTimer = null;
    this.el.nicknameInput.value = getStoredNickname();
    this.el.nicknameInput.addEventListener('input', () => {
      const clean = sanitizeHandleClient(this.el.nicknameInput.value);
      if (this.el.nicknameInput.value !== clean) {
        this.el.nicknameInput.value = clean;
      }
      this.clearHandleError();
      this.askAboutHandle();
    });
    this.el.nicknameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.el.btnStart.click();
      }
    });

    this.el.btnModeMap.addEventListener('click', () => this.setMode('map'));
    this.el.btnHoleMap.addEventListener('click', () => this.cb.onOpenMap());
    this.el.btnReplayHole.addEventListener('click', () => this.cb.onReplayHole());
    this.refreshMapCard();
    this.updateStartLabel();
    this.updateHandleUi();
    this.askAboutHandle(0);

    this.el.btnModeChampionship.addEventListener('click', () => this.setMode('championship'));
    this.el.btnModeDaily.addEventListener('click', () => this.setMode('daily'));

    document.getElementById('btn-start').addEventListener('click', () => {
      const nick = this.getValidNickname();
      if (!nick) return;
      this.cb.onStart(this.selectedMode, nick);
    });
    document.getElementById('btn-next-hole').addEventListener('click', () => this.cb.onNextHole());
    document.getElementById('btn-play-again').addEventListener('click', () => this.cb.onPlayAgain());
    document.getElementById('btn-reset-ball').addEventListener('click', () => this.cb.onResetBall());
    document.getElementById('btn-reset-cam').addEventListener('click', () => this.cb.onResetCam());
    document.getElementById('btn-overview').addEventListener('click', () => this.cb.onToggleOverview());
    this.el.btnRoundShare.addEventListener('click', () => this.cb.onShareRound());
    document.getElementById('btn-hole-share').addEventListener('click', () => this.cb.onShareHole());
    this.el.btnHoleWhatsApp.addEventListener('click', () => this.cb.onWhatsAppHole());
    document.getElementById('btn-download-card').addEventListener('click', () => this.cb.onDownloadCard());

    document.getElementById('btn-title-leaderboard').addEventListener('click', () => {
      this.cb.onOpenLeaderboard(this.selectedMode);
    });
    document.getElementById('btn-hud-leaderboard').addEventListener('click', () => {
      this.cb.onOpenLeaderboard(this.selectedMode);
    });
    document.getElementById('btn-scorecard-leaderboard').addEventListener('click', () => {
      this.cb.onOpenLeaderboard(this.selectedMode);
    });
    document.getElementById('btn-brand-home').addEventListener('click', () => this.cb.onRequestMenu());
    document.getElementById('btn-hud-home').addEventListener('click', () => this.cb.onRequestMenu());
    document.getElementById('btn-scorecard-mode').addEventListener('click', () => this.cb.onRequestMenu());
    document.getElementById('btn-clear-challenge').addEventListener('click', () => this.cb.onClearChallenge());
    document.getElementById('btn-lb-play-mode').addEventListener('click', () => {
      this.cb.onPlayFromLeaderboard(this.activeLeaderboardMode);
    });
    this.el.btnGhostNewsPlay.addEventListener('click', () => this.cb.onGhostNewsPlay());
    document.getElementById('btn-ghost-news-close').addEventListener('click', () => this.cb.onGhostNewsClose());
    document.getElementById('btn-cancel-leave').addEventListener('click', () => this.cb.onCancelLeave());
    document.getElementById('btn-confirm-leave').addEventListener('click', () => this.cb.onConfirmLeave());
    document.getElementById('btn-close-leaderboard').addEventListener('click', () => {
      this.el.leaderboardOverlay.classList.add('hidden');
    });
    this.el.btnLbChampionship.addEventListener('click', () => this.cb.onSwitchLeaderboardTab('championship'));
    this.el.btnLbDaily.addEventListener('click', () => this.cb.onSwitchLeaderboardTab('daily'));

    this.el.holeSelect.addEventListener('change', (e) => {
      this.cb.onSelectHole(Number(e.target.value));
      e.target.blur();
    });
    document.getElementById('btn-mute').addEventListener('click', () => {
      const muted = this.cb.onToggleMute();
      this.el.iconSoundOn.classList.toggle('hidden', muted);
      this.el.iconSoundOff.classList.toggle('hidden', !muted);
    });
  }

  setHandle(nickname) {
    this.el.nicknameInput.value = nickname;
    this.clearHandleError();
    this.askAboutHandle(0);
  }

  // Tells the player whether the handle is free, a moment after they stop typing
  askAboutHandle(delay = HANDLE_CHECK_DELAY_MS) {
    clearTimeout(this.handleTimer);
    this.setHandleStanding(null);
    const nickname = this.getValidNickname({ silent: true });
    if (!nickname) return;
    this.handleTimer = setTimeout(async () => {
      const answer = await this.cb.onCheckHandle(nickname);
      if (!answer || this.getValidNickname({ silent: true }) !== nickname) return; // They typed on
      if (answer.standing === 'taken') this.showHandleTaken(answer.suggestions);
      else if (answer.standing === 'blocked') this.setHandleHint(answer.error, true);
      else this.setHandleStanding(answer.standing);
    }, delay);
  }

  setHandleStanding(standing) {
    this.el.handleStanding.textContent = { free: '✓ Available', yours: '✓ Yours' }[standing] || '';
  }

  showHandleTaken(suggestions = []) {
    this.setHandleHint('Taken. If it\'s yours on another device, use "Move my progress". Or pick:', true);
    this.el.handleIdeas.replaceChildren(
      ...suggestions.map((idea) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = idea;
        button.addEventListener('click', () => this.setHandle(idea));
        return button;
      })
    );
  }

  updateHandleUi() {
    const ready = Boolean(this.getValidNickname({ silent: true }));
    this.el.btnStart.classList.toggle('needs-handle', !ready);
    if (!this.el.handleRow.classList.contains('is-error')) {
      this.setHandleHint('Choose a unique handle (3–12 chars) to play', false);
      this.el.handleHint.classList.toggle('hidden', ready);
    }
  }

  setHandleHint(message, isError) {
    this.el.handleRow.classList.toggle('is-error', isError);
    this.el.handleHint.classList.toggle('is-error', isError);
    this.el.handleHint.textContent = message;
    this.el.handleHint.classList.remove('hidden');
    this.el.handleIdeas.replaceChildren();
    if (isError) this.setHandleStanding(null);
  }

  // When the player tries to start with a handle that won't do
  setHandleError(message, { taken = false, suggestions = [] } = {}) {
    clearTimeout(this.handleTimer);
    this.el.handleRow.classList.remove('is-error');
    void this.el.handleRow.offsetWidth; // replay shake on repeated attempts
    if (taken) this.showHandleTaken(suggestions);
    else this.setHandleHint(message, true);
    this.el.nicknameInput.focus();
  }

  clearHandleError() {
    this.el.handleRow.classList.remove('is-error');
    this.updateHandleUi();
  }

  setHandleChecking(checking) {
    this.el.btnStart.disabled = checking;
    if (checking) this.el.btnStartLabel.textContent = 'Checking handle…';
    else this.updateStartLabel();
  }

  getValidNickname({ silent = false } = {}) {
    const raw = sanitizeHandleClient(this.el.nicknameInput.value);
    if (raw.length < HANDLE_MIN) {
      if (!silent) {
        this.setHandleError('Enter a unique handle (3–12 chars) to play');
      }
      return null;
    }
    return raw;
  }

  setMode(mode) {
    this.selectedMode = ['map', 'daily'].includes(mode) ? mode : 'championship';
    this.el.btnModeMap.classList.toggle('active', this.selectedMode === 'map');
    this.el.btnModeChampionship.classList.toggle('active', this.selectedMode === 'championship');
    this.el.btnModeDaily.classList.toggle('active', this.selectedMode === 'daily');
    this.updateStartLabel();
    this.cb.onModeChanged?.(this.selectedMode);
  }

  updateStartLabel() {
    const onMap = this.selectedMode === 'map';
    // A friend's map hole is raced from the map, any other hole in a round
    const racing = this.holeChallenge && (this.holeChallenge.mode === 'map') === onMap;
    this.el.btnStartLabel.textContent = racing
      ? 'Race the Ghost'
      : onMap
      ? 'Choose a Map'
      : this.selectedMode === 'daily'
      ? 'Start Daily Sprint'
      : 'Tee Off';
  }

  // Hold the start button while a challenge link loads, or the round could begin without its ghost
  setChallengeLoading(loading) {
    this.el.btnStart.disabled = loading;
    if (loading) this.el.btnStartLabel.textContent = 'Fetching the ghost…';
    else this.updateStartLabel();
  }

  refreshMapCard() {
    const done = progress.completeCount;
    const total = [...progress.maps.values()].reduce((sum, m) => sum + m.starTotal, 0);
    this.el.mapModeStars.textContent = `${progress.allStars} / ${total}`;
    this.el.mapModeDesc.textContent = done
      ? `${done} of ${MAPS.length} maps complete. Win all 45 stars on a map to complete it.`
      : `${MAPS.length} maps, 15 holes each. Win all 45 stars on a map to complete it.`;
  }

  setStreak(count) {
    this.el.streakCount.textContent = String(count);
  }

  setDailyPreview(dailyInfo, allHoles = []) {
    if (!dailyInfo) return;
    const names = (dailyInfo.holeIds || [])
      .map((id) => {
        const h = HOLE_BY_ID.get(id) || allHoles.find((x) => x.id === id);
        return h ? (h.number ? `#${h.number} ${h.name}` : h.name) : `#${id}`;
      })
      .join(' • ');
    this.el.dailyHolesPreview.textContent = names || '3 seeded alpine holes';
    this.el.dailyHolesPreview.textContent += '. One splash ends it.';
    if (dailyInfo.resetsInSeconds > 0) {
      this.el.dailyResetTag.textContent = formatCountdown(dailyInfo.resetsInSeconds);
    }
  }

  setChallengeBanner(challengeRun) {
    this.holeChallenge = challengeRun?.holeId ? challengeRun : null;
    this.updateStartLabel();
    if (!challengeRun) {
      this.el.challengeBanner.classList.add('hidden');
      this.el.challengeHudPill.classList.add('hidden');
      return;
    }
    const { nickname, holeId, strokes, mode, totalPoints } = challengeRun;
    const hole = HOLE_BY_ID.get(holeId);
    const target = hole ? strokesText(strokes) : `${totalPoints.toLocaleString()} pts`;
    this.el.challengeBannerText.textContent = hole
      ? `👻 ${nickname} sank ${hole.name} in ${target}. Beat that ghost!`
      : `👻 ${nickname} scored ${target} in the ${mode === 'daily' ? 'Daily Sprint' : '15-Hole'}. Beat that ghost!`;
    this.el.challengeBanner.classList.remove('hidden');

    this.el.challengeHudPill.textContent = `👻 vs ${nickname} (${target})`;
    this.el.challengeHudPill.classList.remove('hidden');
  }

  setChallengePillVisible(visible) {
    this.el.challengeHudPill.classList.toggle('hidden', !visible);
  }

  showTitle() {
    this.el.hud.classList.add('hidden');
    this.el.bottomHud.classList.add('hidden');
    this.el.completeOverlay.classList.add('hidden');
    this.el.scorecardOverlay.classList.add('hidden');
    this.el.leaderboardOverlay.classList.add('hidden');
    this.el.confirmLeaveOverlay.classList.add('hidden');
    this.hideCheer();
    this.refreshMapCard();
    this.el.titleOverlay.classList.remove('hidden');
  }

  // The map covers the whole screen, so everything under it goes away
  hideForMap() {
    for (const el of [this.el.titleOverlay, this.el.completeOverlay, this.el.hud, this.el.bottomHud, this.el.cheer]) {
      el.classList.add('hidden');
    }
  }

  // Tells the player their ghost was beaten. others counts the further players who did it too
  showGhostNews(win, others, canRaceBack) {
    const hole = HOLE_BY_ID.get(win.holeId);
    this.el.ghostNewsTitle.textContent = win.recordMs
      ? `${win.nickname} took your record!`
      : `${win.nickname} beat your ghost!`;
    this.el.ghostNewsText.textContent = win.recordMs
      ? `${hole.name} in ${recordText({ strokes: win.score, ms: win.recordMs })}.`
      : hole
      ? `${hole.name} in ${strokesText(win.score)}. You took ${win.ghostScore}.`
      : `${win.score.toLocaleString()} pts in the ${win.dailyDate ? 'Daily Sprint' : '15-Hole'}. You had ${win.ghostScore.toLocaleString()}.`;
    this.el.ghostNewsMore.textContent =
      others > 0 ? `So did ${others} other player${others === 1 ? '' : 's'}.` : '';
    this.el.btnGhostNewsPlay.textContent = canRaceBack ? 'Win It Back' : "Play Today's Sprint";
    this.el.ghostNewsOverlay.classList.remove('hidden');
  }

  hideGhostNews() {
    this.el.ghostNewsOverlay.classList.add('hidden');
  }

  showConfirmLeave(visible, hasFinishedHole = false) {
    if (visible) {
      this.el.confirmLeaveDesc.textContent = hasFinishedHole
        ? "The holes you've finished stay on the leaderboard. You can't pick this round up again."
        : "You haven't finished a hole yet, so this round won't be on the leaderboard.";
    }
    this.el.confirmLeaveOverlay.classList.toggle('hidden', !visible);
  }

  hideLeaderboard() {
    this.el.leaderboardOverlay.classList.add('hidden');
  }

  updateGhostLegend(primaryLabel, pbLabel) {
    const hasAny = Boolean(primaryLabel || pbLabel);
    this.el.ghostLegend.classList.toggle('hidden', !hasAny);
    this.el.legendPrimary.classList.toggle('hidden', !primaryLabel);
    if (primaryLabel) this.el.legendPrimaryText.textContent = primaryLabel;
    this.el.legendPb.classList.toggle('hidden', !pbLabel);
    if (pbLabel) this.el.legendPbText.textContent = pbLabel;
  }

  setOverviewActive(active) {
    this.el.btnOverview?.classList.toggle('active', active);
    this.el.btnOverview?.setAttribute('aria-pressed', String(active));
  }

  showPlaying(mode) {
    this.hideCheer();
    this.el.titleOverlay.classList.add('hidden');
    this.el.completeOverlay.classList.add('hidden');
    this.el.scorecardOverlay.classList.add('hidden');
    this.el.leaderboardOverlay.classList.add('hidden');
    this.el.hud.classList.remove('hidden');
    this.el.bottomHud.classList.remove('hidden');
    if (this.el.btnResetBall) {
      const restartLabel = mode === 'map' ? 'Restart Hole (R)' : 'Reset Ball (R)';
      this.el.btnResetBall.title = restartLabel;
      this.el.btnResetBall.setAttribute('aria-label', restartLabel);
    }
    this.el.modeBadge.classList.toggle('hidden', mode !== 'daily');
    this.el.holeSelect.classList.toggle('hidden', mode === 'map');
    this.el.btnHoleMap.classList.toggle('hidden', mode !== 'map');
    this.el.totalLabel.textContent = mode === 'map' ? 'BEST' : 'POINTS';
  }

  populateHoleSelect(holes) {
    this.el.holeSelect.innerHTML = '';
    holes.forEach((h, i) => {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = holeLabel(h);
      this.el.holeSelect.appendChild(opt);
    });
  }

  updateHUD(holeIdx, totalHoles, hole, strokes, completedScores, holes) {
    this.el.holeNum.textContent = `HOLE ${holeIdx + 1} / ${totalHoles}`;
    Array.from(this.el.holeSelect.options).forEach((opt, i) => {
      const h = holes[i];
      if (!h) return;
      const done = typeof completedScores[i] === 'number';
      opt.disabled = done;
      if (done) {
        const label = holeLabel(h);
        opt.textContent = `✓ ${Array.from(label).map((ch) => `${ch}\u0336`).join('')}`;
        opt.style.textDecoration = 'line-through';
        opt.style.color = '#8a97a6';
      } else {
        opt.textContent = holeLabel(h);
        opt.style.textDecoration = '';
        opt.style.color = '';
      }
    });
    this.el.holeSelect.value = String(holeIdx);
    this.el.par.textContent = String(hole.par);
    this.el.strokes.textContent = String(strokes);

    let totalPoints = 0;
    completedScores.forEach((s, i) => {
      if (typeof s === 'number') {
        totalPoints += calculateHolePoints(s, holes[i].par);
      }
    });
    this.el.total.textContent = totalPoints.toLocaleString();
  }

  // On the map each hole stands alone, so the score to look at is the player's best on it. A friend's
  // hole that isn't on this player's map comes without a holeCount
  showBestInHud(hole, best, holeCount) {
    this.el.holeNum.textContent = holeCount ? `HOLE ${hole.number} / ${holeCount}` : 'BONUS HOLE';
    this.el.holeName.textContent = hole.name;
    this.el.total.textContent = best ? String(best) : '–';
  }

  showCheer(text) {
    this.el.cheer.textContent = text;
    this.el.cheer.classList.remove('hidden');
  }

  hideCheer() {
    this.el.cheer.classList.add('hidden');
  }

  setPower(power01, visible) {
    this.el.powerPanel.classList.toggle('hidden', !visible);
    if (visible) {
      const pct = Math.round(power01 * 100);
      this.el.powerPercent.textContent = `${pct}%`;
      this.el.powerFill.style.width = `${pct}%`;
    }
  }

  showToast(message) {
    this.el.toast.textContent = message;
    if (!this.el.hud.classList.contains('hidden')) {
      const hudBottom = this.el.hud.getBoundingClientRect().bottom;
      this.el.toast.style.top = hudBottom > 0 ? `${Math.max(82, Math.ceil(hudBottom + 10))}px` : '';
    } else {
      this.el.toast.style.top = '';
    }
    this.el.toast.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.el.toast.classList.add('hidden');
    }, 2200);
  }

  // onMap has the label of the button that leads back to the hole map, when playing from there
  showHoleComplete(hole, strokes, isLastHole, { shareText, rival, rivalStrokes, onMap, isBonus, rollMs, rivalMs, nickname }) {
    this.hideCheer();
    const stars = starsFor(strokes, hole.par);
    this.el.completeStars.innerHTML = starRow(stars);
    this.el.completeStars.setAttribute('aria-label', `${stars} of 3 stars`);
    this.el.completeStarHint.textContent = starHint(stars, hole.par);
    this.el.btnReplayHole.classList.toggle('hidden', !onMap);
    const { label, cls } = scoreCallout(strokes, hole.par);
    const pts = calculateHolePoints(strokes, hole.par);
    this.el.completeBadge.textContent = label;
    this.el.completeBadge.className = `complete-badge ${cls}`.trim();
    this.el.completeTitle.textContent =
      hole.number && !isBonus ? `Hole ${hole.number}: ${hole.name}` : hole.name;
    this.el.completeStrokes.textContent = String(strokes);
    this.el.completePar.textContent = String(hole.par);
    // Points only count in a round; on the map it's the roll that separates equal scores
    this.el.completeLastLabel.textContent = rollMs ? 'ROLL' : 'POINTS';
    this.el.completeDiff.textContent = rollMs ? secondsText(rollMs) : `+${pts}`;
    this.playedAs = nickname;
    this.el.btnNextLabel.textContent = onMap || (isLastHole ? 'View Scorecard' : 'Next Hole');

    const verdict = rivalStrokes ? ghostVerdict(rival, strokes, rivalStrokes, rollMs, rivalMs) : null;
    this.el.completeVerdict.textContent = verdict?.text || '';
    this.el.completeVerdict.className = `complete-verdict ${verdict?.cls || 'hidden'}`;
    this.el.holeSharePrompt.textContent =
      verdict?.cls === 'won' ? `Send it back to ${rival}` : 'Dare a friend to beat your ghost';
    this.el.btnHoleWhatsApp.href = whatsAppLink(shareText);
    this.el.completeOverlay.classList.remove('hidden');
  }

  // The hole's list on the card for a finished map hole. null leaves it out
  setHoleRecords(board) {
    this.el.completeRecords.classList.toggle('hidden', !board);
    this.el.recordRows.innerHTML = '';
    this.el.btnHoleRecords.classList.toggle('hidden', !board?.top);
    if (!board) return;
    if (!board.top) {
      this.el.recordPlace.textContent = board.loading
        ? 'Finding your place…'
        : board.off
        ? "This is a test version, so records aren't saved"
        : "Not saved yet. We'll try again when you're back online";
      return;
    }
    const { best, mine, top, total } = board;
    this.el.recordPlace.textContent =
      mine.rank === 1
        ? best
          ? '👑 You have the record!'
          : '👑 You still have the record'
        : best
        ? `You're ${ordinal(mine.rank)} of ${total.toLocaleString()}`
        : `Your best keeps you ${ordinal(mine.rank)} of ${total.toLocaleString()}`;
    const shown = top.slice(0, 5).map((r, i) => ({ ...r, rank: i + 1 }));
    if (mine.rank > 5) shown.splice(3, 2, { ...mine, nickname: this.playedAs });
    for (const row of shown) {
      const li = document.createElement('li');
      li.classList.toggle('mine', row.id === mine.id);
      li.innerHTML = '<span></span><strong></strong><span></span>';
      li.children[0].textContent = String(row.rank);
      li.children[1].textContent = row.nickname;
      li.children[2].textContent = recordText(row);
      this.el.recordRows.append(li);
    }
  }

  // ---------------- One Hole's Records ----------------
  setBoardColumns(names) {
    this.el.lbHead.innerHTML = names.map((n) => `<th>${n}</th>`).join('');
    const isHole = names.length === 4;
    this.el.lbTabs.classList.toggle('hidden', isHole);
    this.el.lbFooter.classList.toggle('hidden', isHole);
    this.el.leaderboardOverlay.classList.toggle('hole-board', isHole);
  }

  showHoleBoardLoading(hole) {
    this.boardHole = hole.id;
    this.setBoardColumns(['#', 'Player', 'Strokes', 'Roll']);
    this.el.lbTitle.textContent = hole.name;
    this.el.lbMeta.textContent = 'Loading the records…';
    this.el.lbBody.innerHTML = '';
    this.el.leaderboardOverlay.classList.remove('hidden');
  }

  renderHoleBoard(hole, board) {
    if (this.boardHole !== hole.id) return;
    if (!board || board.total === 0) {
      this.el.lbMeta.textContent = board ? 'No records yet. Set the first one!' : "The records couldn't be loaded";
      return;
    }
    this.el.lbMeta.textContent = 'Fewest strokes wins, then the shortest roll. Aiming time never counts.';
    this.addBoardRows(board, ({ strokes }) => strokes);
  }

  addBoardRows(board, strokesCell) {
    const rows = board.top.map((r, i) => ({ ...r, rank: i + 1 }));
    if (board.mine && !rows.some((r) => r.id === board.mine.id)) rows.push({ ...board.mine, nickname: 'You' });
    for (const row of rows) {
      const tr = document.createElement('tr');
      tr.classList.toggle('mine', row.id === board.mine?.id);
      tr.innerHTML = `
        <td><strong>${row.rank === 1 ? '👑' : row.rank}</strong></td>
        <td><strong>${escapeHtml(row.nickname)}</strong></td>
        <td>${strokesCell(row)}</td>
        <td>${secondsText(row.ms)}</td>
      `;
      this.el.lbBody.append(tr);
    }
  }

  // ---------------- One Map's Leaderboard ----------------
  showMapBoardLoading(map) {
    this.boardHole = map.id;
    this.setBoardColumns(['#', 'Player', 'Strokes', 'Roll']);
    this.el.lbTitle.textContent = map.name;
    this.el.lbMeta.textContent = 'Loading the leaderboard…';
    this.el.lbBody.innerHTML = '';
    this.el.leaderboardOverlay.classList.remove('hidden');
  }

  renderMapBoard(map, board) {
    if (this.boardHole !== map.id) return;
    if (!board) {
      this.el.lbMeta.textContent = "The leaderboard couldn't be loaded";
      return;
    }
    const { done, spots } = board;
    const rule = `Your records on all ${spots} holes, added up. Most under par wins, then the shortest roll.`;
    const left = board.mine ? '' : done > 0 ? ` You have ${done} of ${spots}.` : ' Finish a hole to start yours.';
    const first = board.total === 0 ? ` Nobody has all ${spots} yet. Be the first!` : '';
    this.el.lbMeta.textContent = rule + left + first;
    this.addBoardRows(board, ({ strokes, under }) => `${strokes} <small>(${toParText(-under)})</small>`);
  }

  // null while the round is still saving
  setRoundShare(shareText) {
    const ready = Boolean(shareText);
    this.el.btnRoundShare.disabled = !ready;
    this.el.btnRoundWhatsApp.classList.toggle('disabled', !ready);
    if (ready) this.el.btnRoundWhatsApp.href = whatsAppLink(shareText);
    else this.el.btnRoundWhatsApp.removeAttribute('href');
  }

  // failedHoleIdx is the hole where a splash ended the round, or -1
  showScorecard(holes, scores, mode, failedHoleIdx) {
    this.el.completeOverlay.classList.add('hidden');
    let totalPar = 0;
    let totalStrokes = 0;
    let totalPoints = 0;
    let playedCount = 0;
    this.el.scorecardBody.innerHTML = '';

    const ended = failedHoleIdx >= 0;
    this.el.playAgainLabel.textContent = ended ? 'Try Again' : 'Play Again';
    this.el.scorecardTitle.textContent = ended
      ? 'Splash! Round over'
      : mode === 'daily' ? 'Daily Sprint Scorecard' : 'Official Scorecard';

    holes.forEach((h, i) => {
      const hasScore = typeof scores[i] === 'number';

      const tr = document.createElement('tr');
      if (hasScore) {
        const st = scores[i];
        const pts = calculateHolePoints(st, h.par);
        totalPar += h.par;
        totalStrokes += st;
        totalPoints += pts;
        playedCount += 1;
        tr.innerHTML = `
          <td><strong>#${h.number ?? i + 1}</strong></td>
          <td>${escapeHtml(h.name)}</td>
          <td>${h.par}</td>
          <td><strong>${st}</strong></td>
          <td><span class="diff-pill ${pointsClass(st, h.par)}">+${pts}</span></td>
        `;
      } else if (i === failedHoleIdx) {
        tr.innerHTML = `
          <td><strong>#${h.number ?? i + 1}</strong></td>
          <td>${escapeHtml(h.name)}</td>
          <td>${h.par}</td>
          <td>💧</td>
          <td><span class="diff-pill over">0</span></td>
        `;
      } else {
        tr.innerHTML = `
          <td><strong>#${h.number ?? i + 1}</strong></td>
          <td>${escapeHtml(h.name)}</td>
          <td>${h.par}</td>
          <td>—</td>
          <td>—</td>
        `;
      }
      this.el.scorecardBody.appendChild(tr);
    });

    const totalClass =
      playedCount > 0 && totalPoints > playedCount * 200
        ? 'under'
        : playedCount > 0 && totalPoints === playedCount * 200
        ? 'even'
        : 'over';

    const rankText = courseRank(totalPoints, playedCount);
    this.el.scorecardRank.textContent = `${rankText} • ${totalPoints.toLocaleString()} pts`;
    this.el.scorecardGlobalRank.textContent = 'Saving to leaderboard…';
    this.el.scorecardGlobalRank.classList.remove('hidden');

    this.el.scTotalPar.innerHTML = `<strong>${totalPar}</strong>`;
    this.el.scTotalStrokes.innerHTML = `<strong>${totalStrokes}</strong>`;
    this.el.scTotalDiff.innerHTML = `<span class="diff-pill ${totalClass}">${totalPoints.toLocaleString()} pts</span>`;
    this.el.scorecardOverlay.classList.remove('hidden');
    return { totalPoints, totalStrokes, totalPar, rankText };
  }

  setScorecardNotRanked() {
    this.el.scorecardGlobalRank.textContent = 'Sink a hole to get on the board';
  }

  setScorecardNotSaved(isTestVersion) {
    this.el.scorecardGlobalRank.textContent = isTestVersion
      ? "This is a test version, so rounds aren't saved"
      : "Not saved yet. We'll try again when you're back online";
  }

  setScorecardRankResult(rank, mode) {
    const label = mode === 'daily' ? 'Daily Sprint' : 'Global';
    this.el.scorecardGlobalRank.textContent = `🏆 ${label} Rank #${rank}`;
  }

  showLeaderboardLoading(mode) {
    this.boardHole = null;
    this.setBoardColumns(['#', 'Player', 'Holes', 'Strokes', 'Points', 'Ghost']);
    this.el.lbTitle.textContent = 'Leaderboard';
    this.activeLeaderboardMode = mode === 'daily' ? 'daily' : 'championship';
    this.el.btnLbChampionship.classList.toggle('active', this.activeLeaderboardMode !== 'daily');
    this.el.btnLbDaily.classList.toggle('active', this.activeLeaderboardMode === 'daily');
    this.el.lbPlayLabel.textContent =
      this.activeLeaderboardMode === 'daily' ? 'Play Daily Sprint' : 'Play Championship';
    this.el.lbMeta.textContent = 'Loading standings…';
    this.el.lbBody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:20px;">Loading…</td></tr>';
    this.el.leaderboardOverlay.classList.remove('hidden');
  }

  renderLeaderboard(mode, data) {
    if (this.boardHole) return; // A hole's list was opened in the meantime
    this.activeLeaderboardMode = mode === 'daily' ? 'daily' : 'championship';
    this.el.btnLbChampionship.classList.toggle('active', this.activeLeaderboardMode !== 'daily');
    this.el.btnLbDaily.classList.toggle('active', this.activeLeaderboardMode === 'daily');
    this.el.lbPlayLabel.textContent =
      this.activeLeaderboardMode === 'daily' ? 'Play Daily Sprint' : 'Play Championship';
    const clubPrefix = data?.club ? `${data.club.name} · ` : '';
    this.el.lbMeta.textContent =
      mode === 'daily'
        ? `${clubPrefix}Daily Sprint Standings (${data.date}) — Top 25`
        : `${clubPrefix}15-Hole Championship Standings — Top 25`;

    const entries = data?.entries || [];
    this.el.lbBody.innerHTML = '';
    if (entries.length === 0) {
      this.el.lbBody.innerHTML =
        '<tr><td colspan="6" style="text-align:center;padding:20px;color:#5a687c;">No runs recorded yet. Be the first on the board!</td></tr>';
      return;
    }

    const totalPossible = mode === 'daily' ? 3 : 15;
    entries.forEach((entry, idx) => {
      const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${medal}</strong></td>
        <td><strong>${escapeHtml(entry.nickname)}</strong></td>
        <td>${entry.holes_completed}/${totalPossible}</td>
        <td>${entry.total_strokes}</td>
        <td><span class="diff-pill under">${Number(entry.total_points).toLocaleString()}</span></td>
        <td><button class="lb-race-btn" type="button">⚔️ Race</button></td>
      `;
      tr.querySelector('.lb-race-btn').addEventListener('click', () => {
        this.cb.onRaceChallengeId(entry.id);
      });
      this.el.lbBody.appendChild(tr);
    });
  }
}
