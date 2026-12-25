// Lifetime solo player statistics persisted locally in localStorage.
// Combined with live map stars, records held, and daily streak in the Profile & Stats modal.

const KEY_STATS = 'cokegolf_stats_v1';

const EMPTY = {
  holesPlayed: 0,
  totalPutts: 0,
  holesInOne: 0,
  eagles: 0,
  birdies: 0,
  pars: 0,
  roundsCompleted: 0,
  bestChampionshipPts: 0,
  bestDailyPts: 0,
};

export function createStatsStore(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  function read() {
    if (!storage) return { ...EMPTY };
    try {
      const parsed = JSON.parse(storage.getItem(KEY_STATS) || 'null');
      if (parsed && typeof parsed === 'object') {
        const out = { ...EMPTY };
        for (const k of Object.keys(EMPTY)) {
          const n = Number(parsed[k]);
          out[k] = Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
        }
        return out;
      }
    } catch {
      // ignore storage errors
    }
    return { ...EMPTY };
  }

  function write(data) {
    if (!storage) return;
    try {
      storage.setItem(KEY_STATS, JSON.stringify(data));
    } catch {
      // ignore storage errors
    }
  }

  function recordHole({ strokes, par }) {
    if (!(strokes > 0) || !(par > 0)) return read();
    const s = read();
    s.holesPlayed += 1;
    s.totalPutts += strokes;
    if (strokes === 1) s.holesInOne += 1;
    else if (strokes - par <= -2) s.eagles += 1;
    else if (strokes - par === -1) s.birdies += 1;
    else if (strokes === par) s.pars += 1;
    write(s);
    return s;
  }

  function recordRound({ mode, totalPoints, completed }) {
    const s = read();
    if (completed) s.roundsCompleted += 1;
    const pts = Math.max(0, Math.round(Number(totalPoints) || 0));
    if (mode === 'championship' && pts > s.bestChampionshipPts) s.bestChampionshipPts = pts;
    if (mode === 'daily' && pts > s.bestDailyPts) s.bestDailyPts = pts;
    write(s);
    return s;
  }

  return { read, recordHole, recordRound };
}

export const playerStats = createStatsStore();
