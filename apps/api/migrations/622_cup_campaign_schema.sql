-- Cup sponsor campaigns sit beside official tournaments and community events.
-- Existing play, cups, prize pots, Arena cash rewards, and wallets stay unchanged.
-- A cup with no campaign row behaves exactly as it does today.

ALTER TABLE tournaments
  ADD COLUMN IF NOT EXISTS sponsor_name text,
  ADD COLUMN IF NOT EXISTS sponsor_logo_url text,
  ADD COLUMN IF NOT EXISTS sponsor_user_id uuid REFERENCES users(id);

CREATE TABLE IF NOT EXISTS cup_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_kind text NOT NULL,
  entity_id uuid NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  sponsor_name text NOT NULL DEFAULT '',
  sponsor_logo_url text NOT NULL DEFAULT '',
  sponsor_user_id uuid REFERENCES users(id),
  sponsor_message text NOT NULL DEFAULT '',
  post_game_note text NOT NULL DEFAULT '',
  points_enabled boolean NOT NULL DEFAULT false,
  points_name text NOT NULL DEFAULT '',
  points_symbol text NOT NULL DEFAULT '',
  points_per_win int NOT NULL DEFAULT 0,
  points_for_finish int NOT NULL DEFAULT 0,
  points_for_invite int NOT NULL DEFAULT 0,
  min_moves int,
  daily_win_cap int,
  same_opponent_cap int,
  daily_points_cap int,
  lifetime_points_cap int,
  welcome_back_enabled boolean NOT NULL DEFAULT false,
  welcome_back_idle_days int,
  welcome_back_multiplier numeric(8,4),
  claim_cap_per_player int,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  CONSTRAINT cup_campaigns_kind CHECK (entity_kind IN ('tournament', 'event')),
  CONSTRAINT cup_campaigns_entity UNIQUE (entity_kind, entity_id)
);

CREATE TABLE IF NOT EXISTS cup_campaign_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES cup_campaigns(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  offer_type text NOT NULL,
  percent_off numeric(8,4),
  amount_off numeric(12,2),
  min_spend numeric(12,2),
  points_cost int,
  milestone_wins int,
  expiry_days int,
  total_cap int,
  one_per_player boolean NOT NULL DEFAULT true,
  claim_note text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  CONSTRAINT cup_campaign_offers_type CHECK (offer_type IN ('percent_off', 'fixed_off', 'free_item', 'perk'))
);

CREATE INDEX IF NOT EXISTS cup_campaign_offers_campaign_idx
  ON cup_campaign_offers (campaign_id, sort_order, created_at);

CREATE TABLE IF NOT EXISTS cup_campaign_progress (
  campaign_id uuid NOT NULL REFERENCES cup_campaigns(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id),
  wins int NOT NULL DEFAULT 0,
  finished boolean NOT NULL DEFAULT false,
  invites int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (campaign_id, user_id)
);

CREATE TABLE IF NOT EXISTS cup_campaign_wins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES cup_campaigns(id) ON DELETE CASCADE,
  game_id text NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id),
  opponent_id uuid REFERENCES users(id),
  counted boolean NOT NULL DEFAULT false,
  skip_reason text NOT NULL DEFAULT '',
  move_count int NOT NULL DEFAULT 0,
  points_awarded int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  CONSTRAINT cup_campaign_wins_game UNIQUE (game_id, user_id)
);

CREATE INDEX IF NOT EXISTS cup_campaign_wins_user_idx
  ON cup_campaign_wins (campaign_id, user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS cup_campaign_wallets (
  campaign_id uuid NOT NULL REFERENCES cup_campaigns(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id),
  points_balance int NOT NULL DEFAULT 0,
  total_earned int NOT NULL DEFAULT 0,
  total_spent int NOT NULL DEFAULT 0,
  last_earn_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (campaign_id, user_id)
);

CREATE TABLE IF NOT EXISTS cup_campaign_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES cup_campaigns(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id),
  source text NOT NULL,
  source_id text NOT NULL DEFAULT '',
  points int NOT NULL,
  idempotency_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  CONSTRAINT cup_campaign_ledger_idem UNIQUE (idempotency_key)
);

CREATE INDEX IF NOT EXISTS cup_campaign_ledger_user_idx
  ON cup_campaign_ledger (campaign_id, user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS cup_campaign_passes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES cup_campaigns(id) ON DELETE CASCADE,
  offer_id uuid NOT NULL REFERENCES cup_campaign_offers(id),
  user_id uuid NOT NULL REFERENCES users(id),
  code text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  points_spent int NOT NULL DEFAULT 0,
  expires_at timestamptz,
  used_at timestamptz,
  used_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  CONSTRAINT cup_campaign_passes_code UNIQUE (code),
  CONSTRAINT cup_campaign_passes_status CHECK (status IN ('active', 'used', 'expired'))
);

CREATE INDEX IF NOT EXISTS cup_campaign_passes_user_idx
  ON cup_campaign_passes (user_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS cup_campaign_passes_campaign_idx
  ON cup_campaign_passes (campaign_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS cup_campaign_flash (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES cup_campaigns(id) ON DELETE CASCADE,
  title text NOT NULL,
  multiplier numeric(8,4) NOT NULL,
  starts_at timestamptz,
  ends_at timestamptz,
  weekdays int[] NOT NULL DEFAULT '{}',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  CONSTRAINT cup_campaign_flash_mult CHECK (multiplier > 1)
);

CREATE TABLE IF NOT EXISTS cup_campaign_invites (
  campaign_id uuid NOT NULL REFERENCES cup_campaigns(id) ON DELETE CASCADE,
  inviter_id uuid NOT NULL REFERENCES users(id),
  invitee_id uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (campaign_id, invitee_id),
  CONSTRAINT cup_campaign_invites_not_self CHECK (inviter_id <> invitee_id)
);

CREATE TABLE IF NOT EXISTS cup_prize_commissions (
  entity_kind text NOT NULL,
  entity_id uuid NOT NULL,
  payer_user_id uuid NOT NULL REFERENCES users(id),
  prize_amount numeric(12,2) NOT NULL,
  commission_percent numeric(8,4) NOT NULL,
  commission_amount numeric(12,2) NOT NULL,
  currency text NOT NULL,
  cycle int NOT NULL DEFAULT 1,
  held boolean NOT NULL DEFAULT false,
  captured boolean NOT NULL DEFAULT false,
  released boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (entity_kind, entity_id, cycle),
  CONSTRAINT cup_prize_commissions_kind CHECK (entity_kind IN ('tournament', 'event'))
);
