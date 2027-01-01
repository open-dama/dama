-- Align campaign social chrome labels with the Smart Menu social-link editor.
-- Updates previous Dama defaults only. Existing custom values win. No em dashes.

UPDATE platform_settings
SET value = value
  || CASE
       WHEN COALESCE(value->>'social_add', '') IN ('', 'Add social media')
         THEN jsonb_build_object('social_add', 'Add Social Link')
       ELSE '{}'::jsonb
     END
  || CASE
       WHEN COALESCE(value->>'social_name_label', '') IN ('', 'Display name')
         THEN jsonb_build_object('social_name_label', 'Platform Name')
       ELSE '{}'::jsonb
     END
  || CASE
       WHEN COALESCE(value->>'social_name_placeholder', '') IN ('', 'e.g. Cafe Instagram')
         THEN jsonb_build_object('social_name_placeholder', 'e.g. Instagram')
       ELSE '{}'::jsonb
     END
  || CASE
       WHEN COALESCE(value->>'social_icon_label', '') IN ('', 'Icon')
         THEN jsonb_build_object('social_icon_label', 'Icon Auto-detect')
       ELSE '{}'::jsonb
     END
  || CASE
       WHEN COALESCE(value->>'social_url_label', '') IN ('', 'Profile URL')
         THEN jsonb_build_object('social_url_label', 'Target Profile URL')
       ELSE '{}'::jsonb
     END
  || CASE
       WHEN COALESCE(value->>'social_url_placeholder', '') IN ('', 'https://instagram.com/yourpage')
         THEN jsonb_build_object('social_url_placeholder', 'https://instagram.com/your-brand')
       ELSE '{}'::jsonb
     END,
  updated_at = NOW()
WHERE key = 'cup_campaign_chrome';
