-- Arena win rewards: one recorded winner per Arena game.
-- Existing prize, wallet, and cash-out stay unchanged.
-- No em dashes.

CREATE UNIQUE INDEX IF NOT EXISTS arena_win_reward_wins_game_uidx
  ON arena_win_reward_wins (game_id);
