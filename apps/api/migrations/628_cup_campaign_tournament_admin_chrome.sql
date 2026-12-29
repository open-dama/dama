-- Official tournament admin list and detail campaign labels, matching community events.
-- Existing cups, wallets, prizes, and Arena cash stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'col_campaign', 'Campaign',
  'col_unlocked', 'Unlocked',
  'col_redeemed', 'Redeemed',
  'detail_campaign_unlocked_label', 'Offers unlocked',
  'detail_campaign_redeemed_label', 'Offers redeemed'
),
updated_at = NOW()
WHERE key = 'tournament_chrome';
