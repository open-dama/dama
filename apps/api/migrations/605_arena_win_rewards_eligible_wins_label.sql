-- Arena win rewards: dashboard label for eligible wins after the cup gate.
-- Soft-fill only. Does not turn the program on. Existing prize, wallet, and cash-out stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'eligible_wins_label',
  COALESCE(NULLIF(trim(value->>'eligible_wins_label'), ''), 'Eligible wins')
),
    updated_at = NOW()
WHERE key = 'arena_win_rewards_chrome';

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{arena_win_rewards}',
  COALESCE(value->'arena_win_rewards', '{}'::jsonb) || jsonb_build_object(
    'copy_label_eligible_wins_label',
    COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'copy_label_eligible_wins_label'), ''), 'Eligible wins label')
  )
),
    updated_at = NOW()
WHERE key = 'admin_console_chrome';
