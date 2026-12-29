-- Points ledger labels for the host and admin campaign workspace.
-- Existing cups, wallets, prizes, and Arena cash stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'ledger_title', 'Points ledger',
  'ledger_source_label', 'Source',
  'ledger_points_label', 'Points'
),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';
