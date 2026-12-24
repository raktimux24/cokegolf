-- Remembers when a player beats someone's shared ghost, so its owner can be told on their next visit
CREATE TABLE IF NOT EXISTS ghost_wins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ghost_id TEXT NOT NULL,             -- The beaten ghost: a runs.id, or hole_ghosts.run_id for a single hole
  hole_id INTEGER NOT NULL DEFAULT 0, -- 0 when it was a whole round
  winner_id TEXT NOT NULL,            -- The winning ghost, so the owner can race it back
  nickname TEXT NOT NULL,
  score INTEGER NOT NULL,             -- Strokes for a hole, points for a round
  ghost_score INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ghost_wins_ghost
  ON ghost_wins (ghost_id, id);
