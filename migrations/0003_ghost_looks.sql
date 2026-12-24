-- The look a ghost's owner had picked, as "skin.trail.celebration" (src/shared/looks.js). Empty for the
-- standard look and for every ghost from before looks existed
ALTER TABLE hole_ghosts ADD COLUMN look TEXT NOT NULL DEFAULT '';
