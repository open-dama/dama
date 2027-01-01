-- Campaign number, QR, social submenu, expiry, and weekday chrome.
-- Defaults only: existing values win. No em dashes.

UPDATE platform_settings
SET value = jsonb_build_object(
  'door_download_png', 'PNG',
  'door_download_svg', 'SVG',
  'door_link_label', 'Door link',
  'social_nav', 'Social media',
  'tab_social', 'Social media',
  'social_icon_label', 'Icon',
  'social_icon_placeholder', 'Auto from platform',
  'social_remove_confirm', 'Remove this social media link?',
  'offer_expiry_mode_length', 'Length',
  'number_increase', 'Increase',
  'number_decrease', 'Decrease'
) || COALESCE(value, '{}'::jsonb),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';

-- Hosting rail: Social media sits after Setup.
UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{events}',
  (
    SELECT COALESCE(jsonb_agg(next_elem ORDER BY ord), '[]'::jsonb)
    FROM (
      SELECT
        CASE
          WHEN elem->>'route_key' = 'events_campaigns' THEN
            jsonb_set(elem, '{children}', (
              SELECT COALESCE(jsonb_agg(child ORDER BY child_ord), '[]'::jsonb)
              FROM (
                SELECT child, child_ord
                FROM jsonb_array_elements(COALESCE(elem->'children', '[]'::jsonb)) WITH ORDINALITY AS src(child, child_ord)
                UNION ALL
                SELECT jsonb_build_object(
                  'title', COALESCE(NULLIF((SELECT value->>'social_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Social media'),
                  'href', '/events/campaigns/social',
                  'route_key', 'events_campaigns_social'
                ),
                COALESCE((
                  SELECT child_ord + 0.1
                  FROM jsonb_array_elements(COALESCE(elem->'children', '[]'::jsonb)) WITH ORDINALITY AS s(child, child_ord)
                  WHERE child->>'route_key' = 'events_campaigns_setup'
                  LIMIT 1
                ), 2.5)
                WHERE NOT EXISTS (
                  SELECT 1
                  FROM jsonb_array_elements(COALESCE(elem->'children', '[]'::jsonb)) c
                  WHERE c->>'route_key' = 'events_campaigns_social'
                     OR c->>'href' = '/events/campaigns/social'
                )
              ) kids
            ))
          ELSE elem
        END AS next_elem,
        ord
      FROM jsonb_array_elements(COALESCE(value->'events', '[]'::jsonb)) WITH ORDINALITY AS t(elem, ord)
    ) s
  )
),
updated_at = NOW()
WHERE key = 'client_nav';

UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{bottom_nav,events}',
  (
    SELECT COALESCE(jsonb_agg(next_elem ORDER BY ord), '[]'::jsonb)
    FROM (
      SELECT
        CASE
          WHEN elem->>'route_key' = 'events_campaigns' THEN
            jsonb_set(elem, '{children}', (
              SELECT COALESCE(jsonb_agg(child ORDER BY child_ord), '[]'::jsonb)
              FROM (
                SELECT child, child_ord
                FROM jsonb_array_elements(COALESCE(elem->'children', '[]'::jsonb)) WITH ORDINALITY AS src(child, child_ord)
                UNION ALL
                SELECT jsonb_build_object(
                  'title', COALESCE(NULLIF((SELECT value->>'social_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Social media'),
                  'href', '/events/campaigns/social',
                  'route_key', 'events_campaigns_social'
                ),
                COALESCE((
                  SELECT child_ord + 0.1
                  FROM jsonb_array_elements(COALESCE(elem->'children', '[]'::jsonb)) WITH ORDINALITY AS s(child, child_ord)
                  WHERE child->>'route_key' = 'events_campaigns_setup'
                  LIMIT 1
                ), 2.5)
                WHERE NOT EXISTS (
                  SELECT 1
                  FROM jsonb_array_elements(COALESCE(elem->'children', '[]'::jsonb)) c
                  WHERE c->>'route_key' = 'events_campaigns_social'
                     OR c->>'href' = '/events/campaigns/social'
                )
              ) kids
            ))
          ELSE elem
        END AS next_elem,
        ord
      FROM jsonb_array_elements(COALESCE(value->'bottom_nav'->'events', '[]'::jsonb)) WITH ORDINALITY AS t(elem, ord)
    ) s
  )
),
updated_at = NOW()
WHERE key = 'client_nav';

-- Console: add Social media after Setup when the Cup campaigns section exists.
UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{sections}',
  (
    SELECT COALESCE(jsonb_agg(sec_out ORDER BY sec_ord), '[]'::jsonb)
    FROM (
      SELECT
        CASE
          WHEN sec->>'id' = 'cup-campaigns' THEN
            jsonb_set(sec, '{items}', (
              SELECT COALESCE(jsonb_agg(item ORDER BY item_ord), '[]'::jsonb)
              FROM (
                SELECT item, item_ord
                FROM jsonb_array_elements(COALESCE(sec->'items', '[]'::jsonb)) WITH ORDINALITY AS src(item, item_ord)
                UNION ALL
                SELECT jsonb_build_object(
                  'id', 'cup-campaigns-social',
                  'label', COALESCE(NULLIF((SELECT value->>'social_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Social media'),
                  'href', '/cup-campaigns/social'
                ),
                COALESCE((
                  SELECT item_ord + 0.1
                  FROM jsonb_array_elements(COALESCE(sec->'items', '[]'::jsonb)) WITH ORDINALITY AS s(item, item_ord)
                  WHERE item->>'id' = 'cup-campaigns-setup' OR item->>'href' = '/cup-campaigns/setup'
                  LIMIT 1
                ), 2.5)
                WHERE NOT EXISTS (
                  SELECT 1
                  FROM jsonb_array_elements(COALESCE(sec->'items', '[]'::jsonb)) it
                  WHERE it->>'id' = 'cup-campaigns-social' OR it->>'href' = '/cup-campaigns/social'
                )
              ) items
            ))
          ELSE sec
        END AS sec_out,
        sec_ord
      FROM jsonb_array_elements(COALESCE(value->'sections', '[]'::jsonb)) WITH ORDINALITY AS src(sec, sec_ord)
    ) cleaned
  )
),
updated_at = NOW()
WHERE key = 'console_nav';

UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{modules}',
  COALESCE(value->'modules', '[]'::jsonb) || CASE
    WHEN EXISTS (
      SELECT 1 FROM jsonb_array_elements(COALESCE(value->'modules', '[]'::jsonb)) e
      WHERE e->>'href' = '/cup-campaigns/social'
    ) THEN '[]'::jsonb
    ELSE jsonb_build_array(jsonb_build_object(
      'title', COALESCE(NULLIF((SELECT value->>'social_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Social media'),
      'href', '/cup-campaigns/social',
      'body', 'Add each social page and the points a player earns after following.'
    ))
  END
),
updated_at = NOW()
WHERE key = 'console_nav';
