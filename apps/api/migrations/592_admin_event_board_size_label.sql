-- Admin community event detail uses the same Board size label as cup create chrome.
-- Global FMJD board rules stay unchanged.

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'detail_board_size_label', 'Board size'
),
updated_at = NOW()
WHERE key = 'events_admin_chrome';
