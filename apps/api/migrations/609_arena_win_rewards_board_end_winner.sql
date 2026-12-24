-- Arena win rewards: keep the board winner with the saved board end time.
-- Repair can still count a live Arena win if recording is interrupted after the board ends.
-- Existing prize, wallet, and cash-out stay unchanged.
-- No em dashes.

ALTER TABLE arena_win_reward_board_ends
  ADD COLUMN IF NOT EXISTS winner_id text,
  ADD COLUMN IF NOT EXISTS is_draw boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS move_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS end_reason text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS forfeit boolean NOT NULL DEFAULT false;
