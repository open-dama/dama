-- Arena win reward Safety Unlimited and on/off flags.
-- Soft-fill only. Does not turn the program on. Existing prize, wallet, and cash-out stay unchanged.
-- Missing flags keep the current limited brakes. The leftover max reward per player field stays readable and is no longer required.
-- No em dashes.

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'max_paid_wins_enabled', COALESCE((value->>'max_paid_wins_enabled')::boolean, true),
  'max_paid_wins_unlimited', COALESCE((value->>'max_paid_wins_unlimited')::boolean, false),
  'max_wins_paid_enabled', COALESCE((value->>'max_wins_paid_enabled')::boolean, true),
  'max_wins_paid_unlimited', COALESCE((value->>'max_wins_paid_unlimited')::boolean, false),
  'max_wins_funded_enabled', COALESCE((value->>'max_wins_funded_enabled')::boolean, true),
  'max_wins_funded_unlimited', COALESCE((value->>'max_wins_funded_unlimited')::boolean, false),
  'max_wins_showcase_enabled', COALESCE((value->>'max_wins_showcase_enabled')::boolean, true),
  'max_wins_showcase_unlimited', COALESCE((value->>'max_wins_showcase_unlimited')::boolean, false),
  'max_reward_usd_enabled', COALESCE((value->>'max_reward_usd_enabled')::boolean, true),
  'max_reward_usd_unlimited', COALESCE((value->>'max_reward_usd_unlimited')::boolean, COALESCE(NULLIF(trim(value->>'max_reward_usd'), ''), '0')::numeric <= 0),
  'max_reward_etb_enabled', COALESCE((value->>'max_reward_etb_enabled')::boolean, true),
  'max_reward_etb_unlimited', COALESCE((value->>'max_reward_etb_unlimited')::boolean, COALESCE(NULLIF(trim(value->>'max_reward_etb'), ''), '0')::numeric <= 0),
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
  'max_reward_showcase_etb_unlimited', COALESCE((value->>'max_reward_showcase_etb_unlimited')::boolean, COALESCE(NULLIF(trim(value->>'max_reward_showcase_etb'), ''), NULLIF(trim(value->>'max_reward_etb'), ''), '0')::numeric <= 0),
  'same_opponent_enabled', COALESCE((value->>'same_opponent_enabled')::boolean, COALESCE((value->>'same_opponent_paid_win_limit')::int, 0) > 0),
  'same_opponent_unlimited', COALESCE((value->>'same_opponent_unlimited')::boolean, false),
  'min_moves_enabled', COALESCE((value->>'min_moves_enabled')::boolean, COALESCE((value->>'min_moves')::int, 0) > 0),
  'min_moves_unlimited', COALESCE((value->>'min_moves_unlimited')::boolean, false)
),
    updated_at = NOW()
WHERE key = 'arena_win_rewards';

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{arena_win_rewards}',
  COALESCE(value->'arena_win_rewards', '{}'::jsonb) || jsonb_build_object(
    'unlimited_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'unlimited_label'), ''), 'Unlimited'),
    'brake_on_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'brake_on_label'), ''), 'On'),
    'unlimited_placeholder', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'unlimited_placeholder'), ''), 'Unlimited'),
    'copy_label_unlimited_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'copy_label_unlimited_label'), ''), 'Unlimited label'),
    'copy_label_limits_title', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'copy_label_limits_title'), ''), 'This Arena limits title'),
    'copy_label_max_paid_wins_fmt', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'copy_label_max_paid_wins_fmt'), ''), 'Max paid wins format'),
    'copy_label_max_reward_fmt', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'copy_label_max_reward_fmt'), ''), 'Max reward format'),
    'copy_label_same_opponent_fmt', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'copy_label_same_opponent_fmt'), ''), 'Same opponent paid wins format'),
    'copy_label_min_moves_fmt', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'copy_label_min_moves_fmt'), ''), 'Minimum moves format')
  )
),
    updated_at = NOW()
WHERE key = 'admin_console_chrome';

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'unlimited_label', COALESCE(NULLIF(trim(value->>'unlimited_label'), ''), 'Unlimited'),
  'limits_title', COALESCE(NULLIF(trim(value->>'limits_title'), ''), 'This Arena limits'),
  'max_paid_wins_fmt', COALESCE(NULLIF(trim(value->>'max_paid_wins_fmt'), ''), 'Max paid wins: {value}'),
  'max_reward_fmt', COALESCE(NULLIF(trim(value->>'max_reward_fmt'), ''), 'Max reward: {value} {currency}'),
  'same_opponent_fmt', COALESCE(NULLIF(trim(value->>'same_opponent_fmt'), ''), 'Same opponent paid wins: {value}'),
  'min_moves_fmt', COALESCE(NULLIF(trim(value->>'min_moves_fmt'), ''), 'Minimum moves: {value}')
),
    updated_at = NOW()
WHERE key = 'arena_win_rewards_chrome';
