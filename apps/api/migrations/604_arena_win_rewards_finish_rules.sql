-- Arena win rewards: lock admin rules at Arena finish.
-- Existing prize, wallet, and cash-out stay unchanged. Does not turn the program on.
-- No em dashes.

CREATE TABLE IF NOT EXISTS arena_win_reward_cup_rules (
  entity_kind text NOT NULL,
  entity_id uuid NOT NULL,
  settings jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (entity_kind, entity_id),
  CONSTRAINT arena_win_reward_cup_rules_kind CHECK (entity_kind IN ('tournament', 'event'))
);
