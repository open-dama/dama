-- Record how a board game ended so Stop/resign is not scored as an earned win.
ALTER TABLE match_history
  ADD COLUMN IF NOT EXISTS end_reason text NOT NULL DEFAULT '';
