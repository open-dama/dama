-- Campaign operations IA: dedicated nav, list page size, and table chrome.
-- Existing cups, wallets, prizes, Arena cash, and join QR stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'list_page_size', '25',
  'search_placeholder', 'Search campaigns',
  'search_passes_placeholder', 'Search passes',
  'filter_all', 'All',
  'filter_on', 'On',
  'filter_off', 'Off',
  'filter_kind_all', 'All cups',
  'filter_status_all', 'All statuses',
  'campaigns_nav', 'Campaigns',
  'settings_nav', 'Campaign settings',
  'host_campaigns_title', 'Cup campaigns',
  'host_campaigns_blurb', 'Open a cup campaign to set offers, then redeem player passes.',
  'player_offers_nav', 'Cup offers',
  'player_offers_title', 'Cup offers',
  'player_offers_blurb', 'Claim unlocked offers, then show the pass QR to the host.',
  'pass_history_title', 'Pass history',
  'recent_redemptions_title', 'Recent redemptions',
  'empty_campaigns', 'No cup campaigns yet.',
  'empty_redemptions', 'No redeemed passes yet.',
  'empty_members', 'No campaign members yet.',
  'empty_invites', 'No campaign invites yet.',
  'empty_ledger', 'No campaign ledger rows yet.',
  'col_cup', 'Cup',
  'col_kind', 'Kind',
  'col_sponsor', 'Sponsor',
  'col_status', 'Status',
  'col_unlocked', 'Unlocked',
  'col_redeemed', 'Redeemed',
  'col_active_passes', 'Active passes',
  'col_updated', 'Updated',
  'col_open', 'Open',
  'col_code', 'Code',
  'col_offer', 'Offer',
  'col_player', 'Player',
  'col_used_at', 'Redeemed at',
  'col_wins', 'Wins',
  'col_points', 'Points',
  'col_inviter', 'Inviter',
  'col_invitee', 'Invitee',
  'col_source', 'Source',
  'col_created', 'Created',
  'open_campaign', 'Open campaign',
  'redeem_page_title', 'Redeem pass',
  'redeem_page_blurb', 'Scan or type a player pass, verify once, then stay on this page.',
  'settings_page_title', 'Campaign settings',
  'load_failed', 'Could not load cup campaigns.',
  'chrome_unavailable', 'Cup campaign is unavailable right now.'
),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';

-- Hosting rail and bottom nav: Campaigns + Redeem pass after My hosted tournaments.
UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{events}',
  (
    SELECT COALESCE(jsonb_agg(elem ORDER BY ord), '[]'::jsonb)
    FROM (
      SELECT elem, ordinality AS ord
      FROM jsonb_array_elements(COALESCE(value->'events', '[]'::jsonb)) WITH ORDINALITY AS t(elem, ordinality)
      WHERE elem->>'route_key' IS DISTINCT FROM 'events_campaigns'
        AND elem->>'route_key' IS DISTINCT FROM 'events_redeem'
      UNION ALL
      SELECT '{"title": "Campaigns", "href": "/events/campaigns", "route_key": "events_campaigns"}'::jsonb, 25
      WHERE NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(COALESCE(value->'events', '[]'::jsonb)) e
        WHERE e->>'route_key' = 'events_campaigns'
      )
      UNION ALL
      SELECT '{"title": "Redeem pass", "href": "/events/redeem", "route_key": "events_redeem"}'::jsonb, 26
      WHERE NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(COALESCE(value->'events', '[]'::jsonb)) e
        WHERE e->>'route_key' = 'events_redeem'
      )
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
    SELECT COALESCE(jsonb_agg(elem ORDER BY ord), '[]'::jsonb)
    FROM (
      SELECT elem, ordinality AS ord
      FROM jsonb_array_elements(COALESCE(value->'bottom_nav'->'events', '[]'::jsonb)) WITH ORDINALITY AS t(elem, ordinality)
      WHERE elem->>'route_key' IS DISTINCT FROM 'events_campaigns'
        AND elem->>'route_key' IS DISTINCT FROM 'events_redeem'
      UNION ALL
      SELECT '{"title": "Campaigns", "href": "/events/campaigns", "route_key": "events_campaigns"}'::jsonb, 25
      WHERE NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(COALESCE(value->'bottom_nav'->'events', '[]'::jsonb)) e
        WHERE e->>'route_key' = 'events_campaigns'
      )
      UNION ALL
      SELECT '{"title": "Redeem pass", "href": "/events/redeem", "route_key": "events_redeem"}'::jsonb, 26
      WHERE NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(COALESCE(value->'bottom_nav'->'events', '[]'::jsonb)) e
        WHERE e->>'route_key' = 'events_redeem'
      )
    ) s
  )
),
updated_at = NOW()
WHERE key = 'client_nav';

-- Player portal: Cup offers.
UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{player}',
  COALESCE(value->'player', '[]'::jsonb) || CASE
    WHEN EXISTS (
      SELECT 1 FROM jsonb_array_elements(COALESCE(value->'player', '[]'::jsonb)) e
      WHERE e->>'route_key' = 'cup_offers'
    ) THEN '[]'::jsonb
    ELSE '[{"title": "Cup offers", "href": "/cup-offers", "route_key": "cup_offers"}]'::jsonb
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
    ELSE '[{"title": "Cup offers", "href": "/cup-offers", "route_key": "cup_offers"}]'::jsonb
  END
),
updated_at = NOW()
WHERE key = 'client_nav'
  AND value ? 'dashboard';

-- Console Competition leaves: campaigns, redeem, settings.
UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{sections}',
  (
    SELECT COALESCE(jsonb_agg(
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
              SELECT COALESCE(jsonb_agg(item), '[]'::jsonb)
              FROM (
                SELECT item
                FROM jsonb_array_elements(COALESCE(sec->'items', '[]'::jsonb)) AS item
                WHERE item->>'id' IS DISTINCT FROM 'cup-campaigns-redeem'
                  AND item->>'id' IS DISTINCT FROM 'cup-campaigns-settings'
                  AND item->>'href' IS DISTINCT FROM '/cup-campaigns/redeem'
                  AND item->>'href' IS DISTINCT FROM '/cup-campaigns/settings'
                UNION ALL
                SELECT jsonb_build_object(
                  'id', 'cup-campaigns-redeem',
                  'label', 'Redeem pass',
                  'href', '/cup-campaigns/redeem'
                )
                UNION ALL
                SELECT jsonb_build_object(
                  'id', 'cup-campaigns-settings',
                  'label', 'Campaign settings',
                  'href', '/cup-campaigns/settings'
                )
              ) merged(item)
            )
          )
        ELSE sec
      END
    ), '[]'::jsonb)
    FROM jsonb_array_elements(COALESCE(value->'sections', '[]'::jsonb)) AS sec
  )
),
updated_at = NOW()
WHERE key = 'console_nav';

UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{modules}',
  (
    SELECT COALESCE(jsonb_agg(elem), '[]'::jsonb)
    FROM (
      SELECT elem
      FROM jsonb_array_elements(COALESCE(value->'modules', '[]'::jsonb)) AS elem
      WHERE elem->>'href' IS DISTINCT FROM '/cup-campaigns/redeem'
        AND elem->>'href' IS DISTINCT FROM '/cup-campaigns/settings'
      UNION ALL
      SELECT jsonb_build_object(
        'title', 'Redeem pass',
        'href', '/cup-campaigns/redeem',
        'body', 'Scan or type a player pass QR, verify once, and review recent redemptions.'
      )
      UNION ALL
      SELECT jsonb_build_object(
        'title', 'Campaign settings',
        'href', '/cup-campaigns/settings',
        'body', 'Pass code length, QR filename prefix, and prize commission percents.'
      )
    ) t(elem)
  )
),
updated_at = NOW()
WHERE key = 'console_nav';
