-- Arena win rewards: persist board end time so a live Arena win can still count
-- if recording lands just after cup finish. Existing prize, wallet, and cash-out stay unchanged.
-- No em dashes.

CREATE TABLE IF NOT EXISTS arena_win_reward_board_ends (
  game_id text PRIMARY KEY,
  ended_at timestamptz NOT NULL
);
