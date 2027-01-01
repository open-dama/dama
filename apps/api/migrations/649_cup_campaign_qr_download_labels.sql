-- Smart Menu QR download labels. Updates short PNG/SVG defaults only. No em dashes.

UPDATE platform_settings
SET value = value
  || CASE
       WHEN COALESCE(value->>'door_download_png', '') IN ('', 'PNG')
         THEN jsonb_build_object('door_download_png', 'Download PNG')
       ELSE '{}'::jsonb
     END
  || CASE
       WHEN COALESCE(value->>'door_download_svg', '') IN ('', 'SVG')
         THEN jsonb_build_object('door_download_svg', 'Download SVG')
       ELSE '{}'::jsonb
     END,
  updated_at = NOW()
WHERE key = 'cup_campaign_chrome';
