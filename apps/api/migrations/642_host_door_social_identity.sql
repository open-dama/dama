-- Permanent host and Official door QR, private-club membership, campaign social
-- follow points, and identity signals for same-opponent and social protections.
-- Existing cup join codes, per-cup QR, pass QR, Watch QR, wallets, prizes, and
-- Arena cash stay unchanged. No em dashes.

CREATE TABLE IF NOT EXISTS cup_host_doors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_kind text NOT NULL,
  owner_id text NOT NULL,
  token text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  rotated_at timestamptz,
  CONSTRAINT cup_host_doors_kind CHECK (owner_kind IN ('community', 'official')),
  CONSTRAINT cup_host_doors_owner UNIQUE (owner_kind, owner_id),
  CONSTRAINT cup_host_doors_token UNIQUE (token)
);

CREATE TABLE IF NOT EXISTS cup_host_members (
  owner_kind text NOT NULL,
  owner_id text NOT NULL,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source_kind text NOT NULL DEFAULT '',
  source_id text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_kind, owner_id, user_id),
  CONSTRAINT cup_host_members_kind CHECK (owner_kind IN ('community', 'official'))
);

CREATE INDEX IF NOT EXISTS cup_host_members_user_idx ON cup_host_members (user_id);

CREATE TABLE IF NOT EXISTS cup_identity_signals (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  fingerprint text NOT NULL DEFAULT '',
  visitor_id text NOT NULL DEFAULT '',
  user_agent text NOT NULL DEFAULT '',
  ip_hint text NOT NULL DEFAULT '',
  latitude double precision,
  longitude double precision,
  updated_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS cup_identity_signals_fp_idx ON cup_identity_signals (fingerprint);
CREATE INDEX IF NOT EXISTS cup_identity_signals_visitor_idx ON cup_identity_signals (visitor_id);

CREATE TABLE IF NOT EXISTS cup_campaign_social_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES cup_campaigns(id) ON DELETE CASCADE,
  platform_key text NOT NULL,
  name text NOT NULL,
  url text NOT NULL,
  icon text NOT NULL DEFAULT '',
  points int NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT NOW(),
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  CONSTRAINT cup_campaign_social_points CHECK (points >= 0),
  CONSTRAINT cup_campaign_social_platform UNIQUE (campaign_id, platform_key)
);

CREATE TABLE IF NOT EXISTS cup_campaign_social_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES cup_campaigns(id) ON DELETE CASCADE,
  link_id uuid NOT NULL REFERENCES cup_campaign_social_links(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform_key text NOT NULL,
  state text NOT NULL DEFAULT 'opened',
  opened_at timestamptz NOT NULL DEFAULT NOW(),
  ready_at timestamptz,
  expires_at timestamptz NOT NULL,
  claimed_at timestamptz,
  CONSTRAINT cup_campaign_social_session_state CHECK (state IN ('opened', 'away', 'ready', 'expired', 'claimed'))
);

CREATE INDEX IF NOT EXISTS cup_campaign_social_sessions_user_idx
  ON cup_campaign_social_sessions (campaign_id, user_id, platform_key);

CREATE TABLE IF NOT EXISTS cup_campaign_social_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES cup_campaigns(id) ON DELETE CASCADE,
  link_id uuid REFERENCES cup_campaign_social_links(id) ON DELETE SET NULL,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform_key text NOT NULL,
  fingerprint text NOT NULL DEFAULT '',
  visitor_id text NOT NULL DEFAULT '',
  user_agent text NOT NULL DEFAULT '',
  ip_hint text NOT NULL DEFAULT '',
  latitude double precision,
  longitude double precision,
  points_awarded int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS cup_campaign_social_claims_campaign_idx
  ON cup_campaign_social_claims (campaign_id, platform_key);

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'door_share_path_template', COALESCE(NULLIF(value->>'door_share_path_template', ''), '/?view=host-door&token={token}'),
  'door_token_length', COALESCE((value->>'door_token_length')::int, 16),
  'social_min_away_seconds', COALESCE((value->>'social_min_away_seconds')::int, 8),
  'social_session_ttl_seconds', COALESCE((value->>'social_session_ttl_seconds')::int, 180),
  'gps_cluster_meters', COALESCE((value->>'gps_cluster_meters')::int, 80),
  'social_points_source', COALESCE(NULLIF(value->>'social_points_source', ''), 'social')
),
updated_at = NOW()
WHERE key = 'cup_campaign_settings';
