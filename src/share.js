import { calculateHolePoints } from './shared/course-data.js';

export const GAME_NAME = 'Beat My Putt';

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

export function createShareId() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function challengeLink(runId) {
  return `${window.location.origin}/?challenge=${encodeURIComponent(runId)}`;
}

export function buildHoleShareText(hole, strokes, link) {
  const feat =
    strokes === 1
      ? `I got a hole in one on ${hole.name}!`
      : `I sank ${hole.name} in ${strokes} (par ${hole.par}).`;
  return [
    `⛳ ${GAME_NAME}: ${feat}`,
    link ? `👻 Race my ghost and beat it: ${link}` : `Can you beat it? ${window.location.origin}`,
  ].join('\n');
}

export function buildRoundShareText({ nickname, mode, dailyDate, totalPoints, holes, scores, failedHoleIdx, runId }) {
  const modeTitle = mode === 'daily' ? `Daily Sprint (${dailyDate})` : '15-Hole Championship';
  return [
    `⛳ ${GAME_NAME}: ${modeTitle}`,
    `👤 ${nickname}: ${totalPoints.toLocaleString()} pts`,
    holes.map((h, i) => holeEmoji(scores[i], h.par, i === failedHoleIdx)).join(''),
    runId
      ? `👻 Race my ghost and beat it: ${challengeLink(runId)}`
      : `Can you beat it? ${window.location.origin}`,
  ].join('\n');
}

// Opens WhatsApp with the message written; the player only picks who gets it
export function whatsAppLink(text) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

// Phones get their own share sheet, computers get the message copied.
// Answers 'shared', 'cancelled', 'copied' or 'failed'
export async function shareText(text, useShareSheet) {
  if (useShareSheet && navigator.share) {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
      // No share sheet after all, so copy instead
    }
  }
  return (await copyText(text)) ? 'copied' : 'failed';
}

export async function copyText(text) {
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

  // Orange header band with a jagged alpine skyline cut out of its lower edge
  const grad = ctx.createLinearGradient(0, 0, 1200, 170);
  grad.addColorStop(0, '#f2600c');
  grad.addColorStop(1, '#ff8a1f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 178);
  ctx.beginPath();
  ctx.moveTo(0, 178);
  [
    [0, 164], [90, 146], [170, 166], [290, 140], [390, 168], [500, 150], [610, 167],
    [730, 142], [830, 166], [940, 148], [1040, 168], [1130, 144], [1200, 160],
  ].forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.lineTo(1200, 178);
  ctx.closePath();
  ctx.fillStyle = '#fffcf5';
  ctx.fill();

  // Header brand + mode badge
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px "Fredoka", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(GAME_NAME, 56, 78);

  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  const modeLabel = mode === 'daily' ? `DAILY 3-HOLE SPRINT • ${dailyDate}` : '15-HOLE ALPINE CHAMPIONSHIP';
  ctx.fillText(modeLabel, 58, 114);

  // Right score hero block
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 56px "Fredoka", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${totalPoints.toLocaleString()} pts`, 1144, 78);
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(`${nickname}  •  ${rankLabel}`, 1144, 114);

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
    const pts = hasScore ? calculateHolePoints(scores[i], h.par) : 0;

    ctx.fillStyle = hasScore ? 'rgba(29, 107, 82, 0.08)' : 'rgba(26, 36, 51, 0.04)';
    ctx.strokeStyle = hasScore ? 'rgba(29, 107, 82, 0.22)' : 'rgba(26, 36, 51, 0.1)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#b84300';
    ctx.font = '800 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`HOLE ${h.number ?? i + 1} • PAR ${h.par}`, x + 16, y + 30);

    ctx.fillStyle = '#1a2433';
    ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
    const title = h.name.length > 18 ? `${h.name.slice(0, 17)}…` : h.name;
    ctx.fillText(title, x + 16, y + 54);

    ctx.font = '700 22px "Fredoka", "Plus Jakarta Sans", sans-serif';
    if (hasScore) {
      ctx.fillStyle = scores[i] <= h.par ? '#1d6b52' : '#4e6380';
      ctx.fillText(`${scores[i]} st  (+${pts})`, x + 16, y + cardH - 22);
    } else if (i === failedHoleIdx) {
      ctx.fillStyle = '#b84300';
      ctx.fillText('Splash! (0 pts)', x + 16, y + cardH - 22);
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
    ? `Race this ghost at ${challengeLink(runId).replace('https://', '')}`
    : `Play free at ${window.location.host}`;
  ctx.fillText(footerText, 600, 594);

  const link = document.createElement('a');
  link.download = `beat-my-putt-${mode}-${nickname.toLowerCase().replace(/\s+/g, '-')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
