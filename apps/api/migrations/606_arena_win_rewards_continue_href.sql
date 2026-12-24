-- Arena win rewards: Continue this Arena opens the live cup.
-- Soft-fill only. Does not turn the program on. Existing prize, wallet, and cash-out stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'continue_official_href_fmt',
  COALESCE(NULLIF(trim(value->>'continue_official_href_fmt'), ''), '/?view=tournaments&source=official&id={id}'),
  'continue_community_href_fmt',
  COALESCE(NULLIF(trim(value->>'continue_community_href_fmt'), ''), '/?view=tournaments&source=community&id={id}')
),
    updated_at = NOW()
WHERE key = 'arena_win_rewards_chrome';

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{arena_win_rewards}',
  COALESCE(value->'arena_win_rewards', '{}'::jsonb) || jsonb_build_object(
    'copy_label_continue_official_href_fmt',
    COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'copy_label_continue_official_href_fmt'), ''), 'Continue official Arena href'),
    'copy_label_continue_community_href_fmt',
    COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'copy_label_continue_community_href_fmt'), ''), 'Continue community Arena href')
  )
),
    updated_at = NOW()
WHERE key = 'admin_console_chrome';
