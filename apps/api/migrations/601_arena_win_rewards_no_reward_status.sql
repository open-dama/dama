-- Arena win rewards: dashboard status when a finished cup paid no win reward.
-- Soft-fill only. Does not turn the program on. Existing prize, wallet, and cash-out stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'status_no_reward',
    COALESCE(NULLIF(trim(value->>'status_no_reward'), ''), 'This Arena paid no win reward.')
),
    updated_at = NOW()
WHERE key = 'arena_win_rewards_chrome';

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{arena_win_rewards}',
  COALESCE(value->'arena_win_rewards', '{}'::jsonb) || '{
    "copy_label_status_no_reward": "No reward status"
  }'::jsonb
),
    updated_at = NOW()
WHERE key = 'admin_console_chrome'
  AND COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'copy_label_status_no_reward'), ''), '') = '';

UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{arena_win_rewards,budget_hint}',
  '"A budget above 0 is required before that cup type can pay cash. Budget 0 keeps cash unpaid for that cup type."'::jsonb
),
    updated_at = NOW()
WHERE key = 'admin_console_chrome'
  AND COALESCE(value->'arena_win_rewards'->>'budget_hint', '') IN (
    '',
    'Budget 0 means no platform cap for that cup type.'
  );
