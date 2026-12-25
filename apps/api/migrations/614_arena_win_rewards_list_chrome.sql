-- Arena win rewards list chrome: page size, search debounce, filter, and pending labels.
-- Soft-fill only. Does not turn the program on. Existing prize, wallet, and cash-out stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{arena_win_rewards}',
  COALESCE(value->'arena_win_rewards', '{}'::jsonb) || jsonb_build_object(
    'list_page_size', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'list_page_size'), ''), '25'),
    'search_debounce_ms', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'search_debounce_ms'), ''), '250'),
    'empty_value', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'empty_value'), ''), '-'),
    'filter_all_label', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'filter_all_label'), ''), 'All'),
    'copy_save_pending', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'copy_save_pending'), ''), 'Saving'),
    'progress_load_pending', COALESCE(NULLIF(trim(value->'arena_win_rewards'->>'progress_load_pending'), ''), 'Loading')
  )
),
    updated_at = NOW()
WHERE key = 'admin_console_chrome';
