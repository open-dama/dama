-- Start cup success toast + Open/Live/Finished display labels.
-- Official tournament status stays draft/open/archived; UI uses started_at/finished_at.
-- Labels are copied from existing player chrome. No client invent.

UPDATE platform_settings AS dst
SET value = dst.value || jsonb_strip_nulls(jsonb_build_object(
  'toast_started', COALESCE(
    NULLIF(trim(dst.value->>'toast_started'), ''),
    NULLIF(trim(org.value->>'toast_started'), '')
  ),
  'filter_lifecycle_open_label', COALESCE(
    NULLIF(trim(dst.value->>'filter_lifecycle_open_label'), ''),
    NULLIF(trim(ply.value->>'filter_lifecycle_open_label'), '')
  ),
  'filter_lifecycle_live_label', COALESCE(
    NULLIF(trim(dst.value->>'filter_lifecycle_live_label'), ''),
    NULLIF(trim(ply.value->>'filter_lifecycle_live_label'), '')
  ),
  'filter_lifecycle_finished_label', COALESCE(
    NULLIF(trim(dst.value->>'filter_lifecycle_finished_label'), ''),
    NULLIF(trim(ply.value->>'filter_lifecycle_finished_label'), '')
  )
)),
  updated_at = NOW()
FROM platform_settings AS org, platform_settings AS ply
WHERE dst.key = 'tournament_chrome'
  AND org.key = 'events_organizer_chrome'
  AND ply.key = 'tournaments_player_chrome';

UPDATE platform_settings AS dst
SET value = dst.value || jsonb_strip_nulls(jsonb_build_object(
  'filter_lifecycle_open_label', COALESCE(
    NULLIF(trim(dst.value->>'filter_lifecycle_open_label'), ''),
    NULLIF(trim(ply.value->>'filter_lifecycle_open_label'), '')
  ),
  'filter_lifecycle_live_label', COALESCE(
    NULLIF(trim(dst.value->>'filter_lifecycle_live_label'), ''),
    NULLIF(trim(ply.value->>'filter_lifecycle_live_label'), '')
  ),
  'filter_lifecycle_finished_label', COALESCE(
    NULLIF(trim(dst.value->>'filter_lifecycle_finished_label'), ''),
    NULLIF(trim(ply.value->>'filter_lifecycle_finished_label'), '')
  )
)),
  updated_at = NOW()
FROM platform_settings AS ply
WHERE dst.key = 'events_organizer_chrome'
  AND ply.key = 'events_player_chrome';

UPDATE platform_settings AS dst
SET value = dst.value || jsonb_strip_nulls(jsonb_build_object(
  'filter_lifecycle_open_label', COALESCE(
    NULLIF(trim(dst.value->>'filter_lifecycle_open_label'), ''),
    NULLIF(trim(ply.value->>'filter_lifecycle_open_label'), '')
  ),
  'filter_lifecycle_live_label', COALESCE(
    NULLIF(trim(dst.value->>'filter_lifecycle_live_label'), ''),
    NULLIF(trim(ply.value->>'filter_lifecycle_live_label'), '')
  ),
  'filter_lifecycle_finished_label', COALESCE(
    NULLIF(trim(dst.value->>'filter_lifecycle_finished_label'), ''),
    NULLIF(trim(ply.value->>'filter_lifecycle_finished_label'), '')
  )
)),
  updated_at = NOW()
FROM platform_settings AS ply
WHERE dst.key = 'events_admin_chrome'
  AND ply.key = 'events_player_chrome';
