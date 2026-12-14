-- CokeGolf Competitive & Social v2 Schema
CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('championship', 'daily')),
  daily_date TEXT NOT NULL DEFAULT '',
  holes_completed INTEGER NOT NULL,
  total_strokes INTEGER NOT NULL,
  total_points INTEGER NOT NULL,
  ended_reason TEXT NOT NULL CHECK (ended_reason IN ('completed', 'water', 'oob')),
  holes_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_runs_leaderboard
  ON runs (mode, daily_date, total_points DESC, holes_completed DESC, total_strokes ASC, created_at ASC);

CREATE TABLE IF NOT EXISTS hole_ghosts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('championship', 'daily')),
  daily_date TEXT NOT NULL DEFAULT '',
  hole_id INTEGER NOT NULL,
  nickname TEXT NOT NULL,
  strokes INTEGER NOT NULL,
  points INTEGER NOT NULL,
  duration_ms INTEGER NOT NULL,
  keyframes_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ghosts_best
  ON hole_ghosts (mode, daily_date, hole_id, points DESC, strokes ASC, duration_ms ASC);

CREATE INDEX IF NOT EXISTS idx_ghosts_run
  ON hole_ghosts (run_id, hole_id);

CREATE TABLE IF NOT EXISTS rate_limits (
  ip_hash TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);
