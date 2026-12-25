-- Who owns which player handle. This takes over from `handles`, which kept the players' secret keys as they
-- are; src/handles.js moves what's in there the first time anyone claims a handle
CREATE TABLE IF NOT EXISTS player_handles (
  handle_key TEXT PRIMARY KEY,         -- What makes a handle the same as another (handleKey in src/shared/handles.js)
  handle TEXT NOT NULL,
  owner TEXT NOT NULL,                 -- Made from the secret key. Empty: kept for whoever set the records under it
  held_until TEXT NOT NULL DEFAULT '', -- Set on a handle its owner has swapped for another one
  claimed_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_player_handles_owner
  ON player_handles (owner) WHERE held_until = '' AND owner <> '';

INSERT OR IGNORE INTO player_handles (handle_key, handle, owner, claimed_at)
  SELECT
    replace(replace(replace(replace(replace(replace(lower(nickname), ' ', ''), '_', ''), '-', ''), 'o', '0'), 'l', '1'), 'i', '1'),
    nickname, '', MIN(created_at)
  FROM hole_ghosts
  WHERE daily_date = 'record' AND lower(nickname) <> 'alpineace'
  GROUP BY nickname
  ORDER BY COUNT(*) DESC;
