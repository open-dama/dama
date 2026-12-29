-- Campaign list separator and offer description labels.
-- Existing cups, wallets, prizes, and Arena cash stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'meta_separator', ' · ',
  'offer_description_label', 'Offer description'
),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';
