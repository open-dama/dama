-- Admin Events Formats tab labels. Idempotent. Does not change catalog format flags.

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'catalog_title', COALESCE(NULLIF(trim(value->>'catalog_title'), ''), 'Catalog'),
  'disabled_label', COALESCE(NULLIF(trim(value->>'disabled_label'), ''), 'Disabled')
),
updated_at = NOW()
WHERE key = 'events_admin_chrome';
