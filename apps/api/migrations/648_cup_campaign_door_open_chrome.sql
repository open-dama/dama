-- Host door open-link label, Smart Menu QR card parity. Defaults only. No em dashes.

UPDATE platform_settings
SET value = jsonb_build_object(
  'door_open', 'Open link'
) || COALESCE(value, '{}'::jsonb),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';
