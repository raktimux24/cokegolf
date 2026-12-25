-- Reserves unique player handles (case-insensitive) per player key
CREATE TABLE IF NOT EXISTS handles (
  handle_lower TEXT PRIMARY KEY,
  handle TEXT NOT NULL,
  player_key TEXT NOT NULL UNIQUE,
  updated_at TEXT NOT NULL
);
