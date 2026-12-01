// Points system: fewer strokes = higher points!
export function calculateHolePoints(strokes, par) {
  if (strokes === 1) return 500; // Hole-in-One jackpot!
  const diff = strokes - par;
  if (diff <= -2) return 400; // Eagle or better
  if (diff === -1) return 300; // Birdie
  if (diff === 0) return 200; // Par
  if (diff === 1) return 120; // Bogey
  if (diff === 2) return 60; // Double Bogey
  return Math.max(10, 60 - (diff - 2) * 20);
}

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

function courseRank(totalPoints, holeCount) {
  const avg = holeCount > 0 ? totalPoints / holeCount : 0;
  if (avg >= 300) return 'Alpine Legend';
  if (avg >= 240) return 'Summit Champion';
  if (avg >= 190) return 'Mountain Pro';
  if (avg >= 130) return 'Trail Blazer';
  return 'Alpine Explorer';
}

export class GameUI {
  constructor(callbacks) {
    this.cb = callbacks;
    this.el = {
      hud: document.getElementById('hud'),
      bottomHud: document.getElementById('bottom-hud'),
      holeNum: document.getElementById('hud-hole-num'),
      holeSelect: document.getElementById('hud-hole-select'),
      par: document.getElementById('hud-par'),
      strokes: document.getElementById('hud-strokes'),
      total: document.getElementById('hud-total'),
      powerPanel: document.getElementById('power-panel'),
      powerFill: document.getElementById('power-fill'),
      powerPercent: document.getElementById('power-percent'),
      toast: document.getElementById('toast'),
      titleOverlay: document.getElementById('title-overlay'),
      completeOverlay: document.getElementById('hole-complete-overlay'),
      completeBadge: document.getElementById('complete-badge'),
      completeTitle: document.getElementById('complete-hole-title'),
      completeStrokes: document.getElementById('complete-strokes'),
      completePar: document.getElementById('complete-par'),
      completeDiff: document.getElementById('complete-diff'),
      btnNextLabel: document.getElementById('btn-next-label'),
      scorecardOverlay: document.getElementById('scorecard-overlay'),
      scorecardBody: document.getElementById('scorecard-body'),
      scorecardRank: document.getElementById('scorecard-rank'),
      scTotalPar: document.getElementById('sc-total-par'),
      scTotalStrokes: document.getElementById('sc-total-strokes'),
      scTotalDiff: document.getElementById('sc-total-diff'),
      iconSoundOn: document.getElementById('icon-sound-on'),
      iconSoundOff: document.getElementById('icon-sound-off'),
    };

    this.toastTimer = null;

    document.getElementById('btn-start').addEventListener('click', () => this.cb.onStart());
    document.getElementById('btn-next-hole').addEventListener('click', () => this.cb.onNextHole());
    document.getElementById('btn-play-again').addEventListener('click', () => this.cb.onPlayAgain());
    document.getElementById('btn-reset-ball').addEventListener('click', () => this.cb.onResetBall());
    document.getElementById('btn-reset-cam').addEventListener('click', () => this.cb.onResetCam());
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

  showPlaying() {
    this.el.titleOverlay.classList.add('hidden');
    this.el.completeOverlay.classList.add('hidden');
    this.el.scorecardOverlay.classList.add('hidden');
    this.el.hud.classList.remove('hidden');
    this.el.bottomHud.classList.remove('hidden');
  }

  populateHoleSelect(holes) {
    this.el.holeSelect.innerHTML = '';
    holes.forEach((h, i) => {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = `${h.id}. ${h.name}`;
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
        const label = `${h.id}. ${h.name}`;
        opt.textContent = `✓ ${Array.from(label).map((ch) => `${ch}\u0336`).join('')}`;
        opt.style.textDecoration = 'line-through';
        opt.style.color = '#8a97a6';
      } else {
        opt.textContent = `${h.id}. ${h.name}`;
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
    this.el.toast.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.el.toast.classList.add('hidden');
    }, 2000);
  }

  showHoleComplete(hole, strokes, isLastHole) {
    const { label, cls } = scoreCallout(strokes, hole.par);
    const pts = calculateHolePoints(strokes, hole.par);
    this.el.completeBadge.textContent = label;
    this.el.completeBadge.className = `complete-badge ${cls}`.trim();
    this.el.completeTitle.textContent = `Hole ${hole.id} — ${hole.name}`;
    this.el.completeStrokes.textContent = String(strokes);
    this.el.completePar.textContent = String(hole.par);
    this.el.completeDiff.textContent = `+${pts}`;
    this.el.btnNextLabel.textContent = isLastHole ? 'View Scorecard' : 'Next Hole';
    this.el.completeOverlay.classList.remove('hidden');
  }

  showScorecard(holes, scores, meta = null) {
    this.el.completeOverlay.classList.add('hidden');
    let totalPar = 0;
    let totalStrokes = 0;
    let totalPoints = 0;
    let playedCount = 0;
    this.el.scorecardBody.innerHTML = '';

    holes.forEach((h, i) => {
      const hasScore = typeof scores[i] === 'number';
      const isFailed = meta && meta.endedEarly && i === meta.failedHoleIdx;

      const tr = document.createElement('tr');
      if (hasScore) {
        const st = scores[i];
        const pts = calculateHolePoints(st, h.par);
        totalPar += h.par;
        totalStrokes += st;
        totalPoints += pts;
        playedCount += 1;
        tr.innerHTML = `
          <td><strong>#${h.id}</strong></td>
          <td>${h.name}</td>
          <td>${h.par}</td>
          <td><strong>${st}</strong></td>
          <td><span class="diff-pill ${pointsClass(st, h.par)}">+${pts}</span></td>
        `;
      } else if (isFailed) {
        tr.innerHTML = `
          <td><strong>#${h.id}</strong></td>
          <td>${h.name}</td>
          <td>${h.par}</td>
          <td><strong>DNF</strong></td>
          <td><span class="diff-pill over">0</span></td>
        `;
      } else {
        tr.innerHTML = `
          <td><strong>#${h.id}</strong></td>
          <td>${h.name}</td>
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

    if (meta && meta.endedEarly) {
      this.el.scorecardRank.textContent = `Game Over (${meta.reason}) • ${totalPoints.toLocaleString()} pts`;
    } else {
      this.el.scorecardRank.textContent = `${courseRank(totalPoints, playedCount)} • ${totalPoints.toLocaleString()} pts`;
    }
    this.el.scTotalPar.innerHTML = `<strong>${totalPar}</strong>`;
    this.el.scTotalStrokes.innerHTML = `<strong>${totalStrokes}</strong>`;
    this.el.scTotalDiff.innerHTML = `<span class="diff-pill ${totalClass}">${totalPoints.toLocaleString()} pts</span>`;
    this.el.scorecardOverlay.classList.remove('hidden');
  }
}
