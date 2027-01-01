-- Kind filter helper on the admin campaign list. Defaults only. No em dashes.

UPDATE platform_settings
SET value = jsonb_build_object(
  'col_kind_blurb', 'Show all cups, or only tournaments or events.'
) || COALESCE(value, '{}'::jsonb),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';
