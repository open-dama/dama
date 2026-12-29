-- Player cup-offers copy: cups list heading and global empty states.
-- Host and admin campaign tables keep empty_campaigns and empty_passes.
-- Existing cups, wallets, prizes, Arena cash, and join QR stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'player_cups_title', 'Your cups',
  'empty_player_cups', 'No cups with open offers yet.',
  'empty_player_passes', 'You have no passes yet.'
),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';
