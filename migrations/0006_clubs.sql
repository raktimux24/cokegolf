-- Private Friend Clubs and non-secret owner links on runs (owner_id = publicId('player:' + playerKey))
ALTER TABLE runs ADD COLUMN owner_id TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_runs_owner ON runs (owner_id, mode, daily_date);

CREATE TABLE IF NOT EXISTS clubs (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS club_members (
  club_code TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  map_ids_json TEXT NOT NULL DEFAULT '{}',
  joined_at TEXT NOT NULL,
  PRIMARY KEY (club_code, owner_id)
);
CREATE INDEX IF NOT EXISTS idx_club_members_owner ON club_members (owner_id);
