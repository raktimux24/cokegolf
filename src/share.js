import { calculateHolePoints } from './shared/course-data.js';

function holeEmoji(strokes, par, isFailed) {
  if (isFailed) return '💧';
  if (typeof strokes !== 'number') return '⬜';
  if (strokes === 1) return '🕳️';
  const diff = strokes - par;
  if (diff <= -2) return '🦅';
  if (diff === -1) return '🟢';
  if (diff === 0) return '⚪';
  if (diff === 1) return '🟡';
  return '🟠';
}

export function buildChallengeShareText({
  nickname,
  mode,
  dailyDate,
  totalPoints,
  holes,
  scores,
  endedEarly,
  failedHoleIdx,
  runId,
}) {
  const modeTitle = mode === 'daily' ? `Daily Sprint (${dailyDate})` : '15-Hole Championship';
  const emojis = holes
    .map((h, i) => holeEmoji(scores[i], h.par, endedEarly && i === failedHoleIdx))
    .join('');
  const origin = window.location.origin;
  const link = runId ? `${origin}/?challenge=${encodeURIComponent(runId)}` : origin;

  return [
    `⛳ CokeGolf — ${modeTitle}`,
    `👤 ${nickname}: ${totalPoints.toLocaleString()} pts`,
    emojis,
    runId ? `⚔️ Beat my ghost: ${link}` : link,
  ].join('\n');
}

export async function copyShareSummary(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through
    }
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

export function downloadScorecardPng({
  nickname,
  mode,
  dailyDate,
  totalPoints,
  rankLabel,
  holes,
  scores,
  endedEarly,
  failedHoleIdx,
  runId,
}) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');

  // Cream card base
  ctx.fillStyle = '#fffcf5';
  ctx.fillRect(0, 0, 1200, 630);

  // Coca-Cola crimson header band
  const grad = ctx.createLinearGradient(0, 0, 1200, 170);
  grad.addColorStop(0, '#e30613');
  grad.addColorStop(0.55, '#f40009');
  grad.addColorStop(1, '#b91825');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 175);

  // Dynamic white ribbon wave along bottom of header
  ctx.beginPath();
  ctx.moveTo(0, 152);
  ctx.bezierCurveTo(320, 118, 580, 186, 1200, 140);
  ctx.lineTo(1200, 178);
  ctx.lineTo(0, 178);
  ctx.closePath();
  ctx.fillStyle = '#fffcf5';
  ctx.fill();

  // Header brand + mode badge
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px "Fredoka", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CokeGolf', 56, 86);

  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  const modeLabel = mode === 'daily' ? `DAILY 3-HOLE SPRINT • ${dailyDate}` : '15-HOLE ALPINE CHAMPIONSHIP';
  ctx.fillText(modeLabel, 58, 122);

  // Right score hero block
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 56px "Fredoka", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${totalPoints.toLocaleString()} pts`, 1144, 86);
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(`${nickname}  •  ${rankLabel}`, 1144, 122);

  // Hole result pills grid (up to 5 columns)
  const cols = holes.length <= 3 ? 3 : 5;
  const padX = 56;
  const startY = 205;
  const gap = 16;
  const cardW = (1200 - padX * 2 - gap * (cols - 1)) / cols;
  const cardH = holes.length <= 3 ? 250 : 104;

  holes.forEach((h, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = padX + col * (cardW + gap);
    const y = startY + row * (cardH + 14);

    const hasScore = typeof scores[i] === 'number';
    const isFailed = endedEarly && i === failedHoleIdx;
    const pts = hasScore ? calculateHolePoints(scores[i], h.par) : 0;

    ctx.fillStyle = isFailed
      ? 'rgba(230, 38, 53, 0.09)'
      : hasScore
      ? 'rgba(29, 107, 82, 0.08)'
      : 'rgba(26, 36, 51, 0.04)';
    ctx.strokeStyle = isFailed
      ? 'rgba(230, 38, 53, 0.35)'
      : hasScore
      ? 'rgba(29, 107, 82, 0.22)'
      : 'rgba(26, 36, 51, 0.1)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#e62635';
    ctx.font = '800 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`HOLE ${h.id} • PAR ${h.par}`, x + 16, y + 30);

    ctx.fillStyle = '#1a2433';
    ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
    const title = h.name.length > 18 ? `${h.name.slice(0, 17)}…` : h.name;
    ctx.fillText(title, x + 16, y + 54);

    ctx.font = '700 22px "Fredoka", "Plus Jakarta Sans", sans-serif';
    if (hasScore) {
      ctx.fillStyle = scores[i] <= h.par ? '#1d6b52' : '#4e6380';
      ctx.fillText(`${scores[i]} st  (+${pts})`, x + 16, y + cardH - 22);
    } else if (isFailed) {
      ctx.fillStyle = '#e62635';
      ctx.fillText('DNF (0 pts)', x + 16, y + cardH - 22);
    } else {
      ctx.fillStyle = '#8a97a6';
      ctx.fillText('—', x + 16, y + cardH - 22);
    }
  });

  // Footer challenge callout
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5a687c';
  ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
  const footerText = runId
    ? `Play & race this ghost at cokegolf.meetslimshady07.workers.dev/?challenge=${runId}`
    : 'Play free at cokegolf.meetslimshady07.workers.dev';
  ctx.fillText(footerText, 600, 594);

  const link = document.createElement('a');
  link.download = `cokegolf-${mode}-${nickname.toLowerCase().replace(/\s+/g, '-')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
