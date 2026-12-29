-- Catalog and report labels for host offer and flash controls.
-- Existing cups, wallets, prizes, and Arena cash stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'offer_active_label', 'Offer on',
  'flash_active_label', 'Flash on',
  'kpi_games', 'Games played'
),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';
