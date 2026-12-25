-- Arena win rewards: Cup type budgets get On and Unlimited, and remaining is counted from payout rows.
-- Soft-fill only. Does not turn the program on. Does not rewrite finished cup snapshots.
-- Existing prize, wallet, and cash-out stay unchanged. Missing flags keep the current limited budgets.
-- No em dashes.

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'budget_paid_enabled', COALESCE((value->>'budget_paid_enabled')::boolean, true),
  'budget_paid_unlimited', COALESCE((value->>'budget_paid_unlimited')::boolean, false),
  'budget_funded_enabled', COALESCE((value->>'budget_funded_enabled')::boolean, true),
  'budget_funded_unlimited', COALESCE((value->>'budget_funded_unlimited')::boolean, false),
  'budget_showcase_enabled', COALESCE((value->>'budget_showcase_enabled')::boolean, true),
  'budget_showcase_unlimited', COALESCE((value->>'budget_showcase_unlimited')::boolean, false)
),
    updated_at = NOW()
WHERE key = 'arena_win_rewards';

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{arena_win_rewards}',
  COALESCE(value->'arena_win_rewards', '{}'::jsonb) || jsonb_build_object(
    'budget_hint', 'Each cup type budget is the posted ceiling. Remaining falls as pending and released rewards use that ceiling. On keeps the ceiling. Unlimited removes the total cap. On off also leaves no total cap. Budget 0 with On and Unlimited off keeps cash unpaid for that cup type.',
    'budget_used_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'budget_used_label'), ''), 'Used'),
    'budget_remaining_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'budget_remaining_label'), ''), 'Remaining'),
    'budget_reserved_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'budget_reserved_label'), ''), 'Reserved'),
    'budget_released_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'budget_released_label'), ''), 'Released')
  )
),
    updated_at = NOW()
WHERE key = 'admin_console_chrome';
