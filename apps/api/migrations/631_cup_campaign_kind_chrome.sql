-- Campaign list labels for official tournaments and community cups.
-- Existing cups, wallets, prizes, and Arena cash stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'entity_kind_tournament', 'Official tournament',
  'entity_kind_event', 'Community cup'
),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';
