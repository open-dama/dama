-- Campaign IA order: hosting Campaigns and Redeem sit after My hosted tournaments.
-- Console Competition leaves stay Campaigns, Redeem pass, Campaign settings.
-- Existing cups, wallets, prizes, and Arena cash stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{events}',
  (
    SELECT COALESCE(jsonb_agg(elem ORDER BY sort_key, tie), '[]'::jsonb)
    FROM (
      SELECT
        elem,
        CASE
          WHEN elem->>'route_key' = 'events_campaigns' THEN COALESCE((
            SELECT ordinality
            FROM jsonb_array_elements(COALESCE(value->'events', '[]'::jsonb)) WITH ORDINALITY AS src(e, ordinality)
            WHERE e->>'route_key' IN ('events_list', 'events_events')
            LIMIT 1
          ), 2) + 0.1
          WHEN elem->>'route_key' = 'events_redeem' THEN COALESCE((
            SELECT ordinality
            FROM jsonb_array_elements(COALESCE(value->'events', '[]'::jsonb)) WITH ORDINALITY AS src(e, ordinality)
            WHERE e->>'route_key' IN ('events_list', 'events_events')
            LIMIT 1
          ), 2) + 0.2
          ELSE ordinality::numeric
        END AS sort_key,
        ordinality AS tie
      FROM jsonb_array_elements(COALESCE(value->'events', '[]'::jsonb)) WITH ORDINALITY AS t(elem, ordinality)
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
    SELECT COALESCE(jsonb_agg(elem ORDER BY sort_key, tie), '[]'::jsonb)
    FROM (
      SELECT
        elem,
        CASE
          WHEN elem->>'route_key' = 'events_campaigns' THEN COALESCE((
            SELECT ordinality
            FROM jsonb_array_elements(COALESCE(value->'bottom_nav'->'events', '[]'::jsonb)) WITH ORDINALITY AS src(e, ordinality)
            WHERE e->>'route_key' IN ('events_list', 'events_events')
            LIMIT 1
          ), 2) + 0.1
          WHEN elem->>'route_key' = 'events_redeem' THEN COALESCE((
            SELECT ordinality
            FROM jsonb_array_elements(COALESCE(value->'bottom_nav'->'events', '[]'::jsonb)) WITH ORDINALITY AS src(e, ordinality)
            WHERE e->>'route_key' IN ('events_list', 'events_events')
            LIMIT 1
          ), 2) + 0.2
          ELSE ordinality::numeric
        END AS sort_key,
        ordinality AS tie
      FROM jsonb_array_elements(COALESCE(value->'bottom_nav'->'events', '[]'::jsonb)) WITH ORDINALITY AS t(elem, ordinality)
    ) s
  )
),
updated_at = NOW()
WHERE key = 'client_nav';

UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{player}',
  COALESCE(value->'player', '[]'::jsonb) || CASE
    WHEN EXISTS (
      SELECT 1 FROM jsonb_array_elements(COALESCE(value->'player', '[]'::jsonb)) e
      WHERE e->>'route_key' = 'cup_offers'
    ) THEN '[]'::jsonb
    ELSE jsonb_build_array(jsonb_build_object(
      'title', COALESCE(NULLIF((SELECT value->>'player_offers_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Cup offers'),
      'href', '/cup-offers',
      'route_key', 'cup_offers'
    ))
  END
),
updated_at = NOW()
WHERE key = 'client_nav';

UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{dashboard}',
  COALESCE(value->'dashboard', '[]'::jsonb) || CASE
    WHEN EXISTS (
      SELECT 1 FROM jsonb_array_elements(COALESCE(value->'dashboard', '[]'::jsonb)) e
      WHERE e->>'route_key' = 'cup_offers'
    ) THEN '[]'::jsonb
    ELSE jsonb_build_array(jsonb_build_object(
      'title', COALESCE(NULLIF((SELECT value->>'player_offers_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Cup offers'),
      'href', '/cup-offers',
      'route_key', 'cup_offers'
    ))
  END
),
updated_at = NOW()
WHERE key = 'client_nav';

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{sections}',
  (
    SELECT COALESCE(jsonb_agg(sec_out ORDER BY sec_ord), '[]'::jsonb)
    FROM (
      SELECT
        CASE
          WHEN EXISTS (
            SELECT 1
            FROM jsonb_array_elements(COALESCE(sec->'items', '[]'::jsonb)) AS it
            WHERE it->>'href' IN ('/cup-campaigns', '/tournaments', '/events')
               OR it->>'id' IN ('cup-campaigns', 'tournaments', 'events')
          ) THEN
            jsonb_set(
              sec,
              '{items}',
              (
                SELECT COALESCE(jsonb_agg(item ORDER BY sort_key, tie), '[]'::jsonb)
                FROM (
                  SELECT
                    item,
                    CASE
                      WHEN item->>'href' = '/cup-campaigns' OR item->>'id' = 'cup-campaigns' THEN 900
                      WHEN item->>'href' = '/cup-campaigns/redeem' OR item->>'id' = 'cup-campaigns-redeem' THEN 901
                      WHEN item->>'href' = '/cup-campaigns/settings' OR item->>'id' = 'cup-campaigns-settings' THEN 902
                      ELSE ordinality
                    END AS sort_key,
                    ordinality AS tie
                  FROM jsonb_array_elements(COALESCE(sec->'items', '[]'::jsonb)) WITH ORDINALITY AS src(item, ordinality)
                ) ordered
              )
            )
          ELSE sec
        END AS sec_out,
        ordinality AS sec_ord
      FROM jsonb_array_elements(COALESCE(value->'sections', '[]'::jsonb)) WITH ORDINALITY AS src(sec, ordinality)
    ) sections
  )
),
updated_at = NOW()
WHERE key = 'console_nav';
