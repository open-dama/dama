-- Organizer hosted list headers copied from admin hosted-cups chrome.
-- Title, Players, and Created were missing on events_organizer_chrome.

UPDATE platform_settings AS org
SET value = org.value || jsonb_strip_nulls(jsonb_build_object(
  'list_col_title', COALESCE(
    NULLIF(trim(org.value->>'list_col_title'), ''),
    NULLIF(trim(adm.value->>'hosted_col_title'), '')
  ),
  'list_col_players', COALESCE(
    NULLIF(trim(org.value->>'list_col_players'), ''),
    NULLIF(trim(adm.value->>'hosted_col_players'), '')
  ),
  'list_col_created', COALESCE(
    NULLIF(trim(org.value->>'list_col_created'), ''),
    NULLIF(trim(adm.value->>'hosted_col_created'), '')
  )
)),
  updated_at = NOW()
FROM platform_settings AS adm
WHERE org.key = 'events_organizer_chrome'
  AND adm.key = 'events_admin_chrome';
