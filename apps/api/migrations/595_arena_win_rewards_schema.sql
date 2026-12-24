-- Arena win rewards: progress and pending settle rows.
-- Existing cup points, prize pots, and wallet prize credits stay unchanged.

CREATE TABLE IF NOT EXISTS arena_win_reward_wins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id text NOT NULL,
  entity_kind text NOT NULL,
  entity_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id),
  opponent_id uuid REFERENCES users(id),
  counted boolean NOT NULL DEFAULT false,
  skip_reason text NOT NULL DEFAULT '',
  move_count int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  CONSTRAINT arena_win_reward_wins_kind CHECK (entity_kind IN ('tournament', 'event')),
  CONSTRAINT arena_win_reward_wins_game UNIQUE (game_id, user_id)
);

CREATE INDEX IF NOT EXISTS arena_win_reward_wins_user_idx
  ON arena_win_reward_wins (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS arena_win_reward_wins_cup_idx
  ON arena_win_reward_wins (entity_kind, entity_id, user_id);

CREATE TABLE IF NOT EXISTS arena_win_reward_accounts (
  user_id uuid PRIMARY KEY REFERENCES users(id),
  arena_wins int NOT NULL DEFAULT 0,
  unlocked_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arena_win_reward_cups (
  entity_kind text NOT NULL,
  entity_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id),
  wins int NOT NULL DEFAULT 0,
  gate_cleared_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (entity_kind, entity_id, user_id),
  CONSTRAINT arena_win_reward_cups_kind CHECK (entity_kind IN ('tournament', 'event'))
);

CREATE TABLE IF NOT EXISTS arena_win_reward_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_kind text NOT NULL,
  entity_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id),
  eligible_wins int NOT NULL DEFAULT 0,
  rate numeric(12,4) NOT NULL DEFAULT 0,
  amount numeric(12,2) NOT NULL DEFAULT 0,
  currency text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  skip_reason text NOT NULL DEFAULT '',
  ledger_tx_id uuid,
  settled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  CONSTRAINT arena_win_reward_payouts_kind CHECK (entity_kind IN ('tournament', 'event')),
  CONSTRAINT arena_win_reward_payouts_status CHECK (status IN ('pending', 'settled', 'failed', 'skipped')),
  CONSTRAINT arena_win_reward_payouts_unique UNIQUE (entity_kind, entity_id, user_id)
);

CREATE INDEX IF NOT EXISTS arena_win_reward_payouts_status_idx
  ON arena_win_reward_payouts (status, created_at);
CREATE INDEX IF NOT EXISTS arena_win_reward_payouts_user_idx
  ON arena_win_reward_payouts (user_id, created_at DESC);
