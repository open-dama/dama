-- Close-out labels for host and admin pass redeem.
-- Existing cups, wallets, prizes, and Arena cash stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'redeem_verify', 'Verify',
  'redeem_verifying', 'Verifying',
  'redeem_scan', 'Scan QR',
  'redeem_scan_title', 'Scan pass QR',
  'redeem_scan_blurb', 'Point the camera at the player pass QR.',
  'redeem_scan_start', 'Use camera',
  'redeem_scan_cancel', 'Cancel',
  'redeem_scan_switch', 'Switch camera',
  'redeem_scan_starting', 'Starting camera',
  'redeem_scan_invalid', 'Could not read a pass code from that QR.',
  'redeem_scan_camera', 'Camera access is required to scan pass codes.',
  'redeem_closeout_title', 'Redeem pass',
  'redeem_closeout_blurb', 'Type the pass code or scan the player pass QR, then verify.',
  'redeem_nav', 'Redeem pass'
),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';
