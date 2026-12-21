-- Player arena countdown unit labels, copied from existing organizer/admin chrome.
-- No client-invented unit words.

UPDATE platform_settings AS dst
SET value = dst.value || jsonb_strip_nulls(jsonb_build_object(
  'arena_duration_unit_days', COALESCE(
    NULLIF(trim(dst.value->>'arena_duration_unit_days'), ''),
    NULLIF(trim(org.value->>'arena_duration_unit_days'), '')
  ),
  'arena_duration_unit_hours', COALESCE(
    NULLIF(trim(dst.value->>'arena_duration_unit_hours'), ''),
    NULLIF(trim(org.value->>'arena_duration_unit_hours'), '')
  ),
  'arena_duration_unit_minutes', COALESCE(
    NULLIF(trim(dst.value->>'arena_duration_unit_minutes'), ''),
    NULLIF(trim(org.value->>'arena_duration_unit_minutes'), '')
  ),
  'arena_duration_unit_seconds', COALESCE(
    NULLIF(trim(dst.value->>'arena_duration_unit_seconds'), ''),
    NULLIF(trim(adm.value->'progression'->>'pause_duration_seconds_label'), '')
  )
)),
  updated_at = NOW()
FROM platform_settings AS org, platform_settings AS adm
WHERE dst.key = 'tournaments_player_chrome'
  AND org.key = 'tournament_chrome'
  AND adm.key = 'admin_console_chrome';

UPDATE platform_settings AS dst
SET value = dst.value || jsonb_strip_nulls(jsonb_build_object(
  'arena_duration_unit_days', COALESCE(
    NULLIF(trim(dst.value->>'arena_duration_unit_days'), ''),
    NULLIF(trim(org.value->>'arena_duration_unit_days'), '')
  ),
  'arena_duration_unit_hours', COALESCE(
    NULLIF(trim(dst.value->>'arena_duration_unit_hours'), ''),
    NULLIF(trim(org.value->>'arena_duration_unit_hours'), '')
  ),
  'arena_duration_unit_minutes', COALESCE(
    NULLIF(trim(dst.value->>'arena_duration_unit_minutes'), ''),
    NULLIF(trim(org.value->>'arena_duration_unit_minutes'), '')
  ),
  'arena_duration_unit_seconds', COALESCE(
    NULLIF(trim(dst.value->>'arena_duration_unit_seconds'), ''),
    NULLIF(trim(adm.value->'progression'->>'pause_duration_seconds_label'), '')
  )
)),
  updated_at = NOW()
FROM platform_settings AS org, platform_settings AS adm
WHERE dst.key = 'events_player_chrome'
  AND org.key = 'events_organizer_chrome'
  AND adm.key = 'admin_console_chrome';
