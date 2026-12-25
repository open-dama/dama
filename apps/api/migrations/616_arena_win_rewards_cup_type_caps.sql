-- Arena win rewards: Cup types own win and money caps.
-- Soft-fill missing cup-type caps from leftover live Safety values, then remove unused live Safety cap keys.
-- Does not rewrite finished cup snapshots. Does not turn the program on.
-- Existing prize, wallet, and cash-out stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'max_wins_paid', COALESCE(NULLIF(value->>'max_wins_paid', '')::int, NULLIF(value->>'max_paid_wins_per_player_cup', '')::int),
  'max_wins_funded_free', COALESCE(NULLIF(value->>'max_wins_funded_free', '')::int, NULLIF(value->>'max_paid_wins_per_player_cup', '')::int),
  'max_wins_showcase_free', COALESCE(NULLIF(value->>'max_wins_showcase_free', '')::int, NULLIF(value->>'max_paid_wins_per_player_cup', '')::int),
  'max_wins_paid_enabled', COALESCE((value->>'max_wins_paid_enabled')::boolean, true),
  'max_wins_paid_unlimited', COALESCE((value->>'max_wins_paid_unlimited')::boolean, false),
  'max_wins_funded_enabled', COALESCE((value->>'max_wins_funded_enabled')::boolean, true),
  'max_wins_funded_unlimited', COALESCE((value->>'max_wins_funded_unlimited')::boolean, false),
  'max_wins_showcase_enabled', COALESCE((value->>'max_wins_showcase_enabled')::boolean, true),
  'max_wins_showcase_unlimited', COALESCE((value->>'max_wins_showcase_unlimited')::boolean, false),
  'max_reward_paid_usd', COALESCE(NULLIF(trim(value->>'max_reward_paid_usd'), ''), NULLIF(trim(value->>'max_reward_usd'), ''), NULLIF(trim(value->>'max_reward_per_player_cup'), '')),
  'max_reward_paid_etb', COALESCE(NULLIF(trim(value->>'max_reward_paid_etb'), ''), NULLIF(trim(value->>'max_reward_etb'), ''), NULLIF(trim(value->>'max_reward_per_player_cup'), '')),
  'max_reward_funded_usd', COALESCE(NULLIF(trim(value->>'max_reward_funded_usd'), ''), NULLIF(trim(value->>'max_reward_usd'), ''), NULLIF(trim(value->>'max_reward_per_player_cup'), '')),
  'max_reward_funded_etb', COALESCE(NULLIF(trim(value->>'max_reward_funded_etb'), ''), NULLIF(trim(value->>'max_reward_etb'), ''), NULLIF(trim(value->>'max_reward_per_player_cup'), '')),
  'max_reward_showcase_usd', COALESCE(NULLIF(trim(value->>'max_reward_showcase_usd'), ''), NULLIF(trim(value->>'max_reward_usd'), ''), NULLIF(trim(value->>'max_reward_per_player_cup'), '')),
  'max_reward_showcase_etb', COALESCE(NULLIF(trim(value->>'max_reward_showcase_etb'), ''), NULLIF(trim(value->>'max_reward_etb'), ''), NULLIF(trim(value->>'max_reward_per_player_cup'), '')),
  'max_reward_paid_usd_enabled', COALESCE((value->>'max_reward_paid_usd_enabled')::boolean, true),
  'max_reward_paid_usd_unlimited', COALESCE((value->>'max_reward_paid_usd_unlimited')::boolean, COALESCE(NULLIF(trim(value->>'max_reward_paid_usd'), ''), NULLIF(trim(value->>'max_reward_usd'), ''), '0')::numeric <= 0),
  'max_reward_paid_etb_enabled', COALESCE((value->>'max_reward_paid_etb_enabled')::boolean, true),
  'max_reward_paid_etb_unlimited', COALESCE((value->>'max_reward_paid_etb_unlimited')::boolean, COALESCE(NULLIF(trim(value->>'max_reward_paid_etb'), ''), NULLIF(trim(value->>'max_reward_etb'), ''), '0')::numeric <= 0),
  'max_reward_funded_usd_enabled', COALESCE((value->>'max_reward_funded_usd_enabled')::boolean, true),
  'max_reward_funded_usd_unlimited', COALESCE((value->>'max_reward_funded_usd_unlimited')::boolean, COALESCE(NULLIF(trim(value->>'max_reward_funded_usd'), ''), NULLIF(trim(value->>'max_reward_usd'), ''), '0')::numeric <= 0),
  'max_reward_funded_etb_enabled', COALESCE((value->>'max_reward_funded_etb_enabled')::boolean, true),
  'max_reward_funded_etb_unlimited', COALESCE((value->>'max_reward_funded_etb_unlimited')::boolean, COALESCE(NULLIF(trim(value->>'max_reward_funded_etb'), ''), NULLIF(trim(value->>'max_reward_etb'), ''), '0')::numeric <= 0),
  'max_reward_showcase_usd_enabled', COALESCE((value->>'max_reward_showcase_usd_enabled')::boolean, true),
  'max_reward_showcase_usd_unlimited', COALESCE((value->>'max_reward_showcase_usd_unlimited')::boolean, COALESCE(NULLIF(trim(value->>'max_reward_showcase_usd'), ''), NULLIF(trim(value->>'max_reward_usd'), ''), '0')::numeric <= 0),
  'max_reward_showcase_etb_enabled', COALESCE((value->>'max_reward_showcase_etb_enabled')::boolean, true),
  'max_reward_showcase_etb_unlimited', COALESCE((value->>'max_reward_showcase_etb_unlimited')::boolean, COALESCE(NULLIF(trim(value->>'max_reward_showcase_etb'), ''), NULLIF(trim(value->>'max_reward_etb'), ''), '0')::numeric <= 0)
),
    updated_at = NOW()
WHERE key = 'arena_win_rewards';

UPDATE platform_settings
SET value = value
  - 'max_paid_wins_per_player_cup'
  - 'max_paid_wins_enabled'
  - 'max_paid_wins_unlimited'
  - 'max_reward_per_player_cup'
  - 'max_reward_usd'
  - 'max_reward_usd_enabled'
  - 'max_reward_usd_unlimited'
  - 'max_reward_etb'
  - 'max_reward_etb_enabled'
  - 'max_reward_etb_unlimited',
    updated_at = NOW()
WHERE key = 'arena_win_rewards';

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{arena_win_rewards}',
  COALESCE(value->'arena_win_rewards', '{}'::jsonb)
    - 'max_wins_label'
    - 'max_reward_label'
    - 'max_reward_usd_label'
    - 'max_reward_etb_label'
),
    updated_at = NOW()
WHERE key = 'admin_console_chrome';
