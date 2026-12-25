// Subtle tactile vibration feedback on supported mobile devices (no-op on desktop / iOS Safari).

let lastBounceAt = 0;

function buzz(pattern, muted = false) {
  if (muted) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore restricted/unsupported vibration calls
  }
}

export const haptics = {
  putt(power = 0.5, muted = false) {
    const ms = Math.round(8 + Math.max(0, Math.min(1, power)) * 12);
    buzz(ms, muted);
  },
  bounce(speed = 2, muted = false) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - lastBounceAt < 65) return;
    lastBounceAt = now;
    const ms = Math.round(5 + Math.min(1, speed / 8) * 9);
    buzz(ms, muted);
  },
  splash(muted = false) {
    buzz([18, 28, 30], muted);
  },
  cupDrop(isGreat = false, muted = false) {
    buzz(isGreat ? [14, 24, 18, 24, 34] : [14, 24, 22], muted);
  },
};
