-- Split cup campaign operations into a parent menu with dedicated pages.
-- Existing cups, wallets, prizes, Arena cash, join QR, and per-cup setup stay unchanged.
-- Defaults only: existing chrome values win. No em dashes.

UPDATE platform_settings
SET value = jsonb_build_object(
  'campaigns_parent_nav', 'Cup campaigns',
  'overview_nav', 'Overview',
  'setup_nav', 'Setup',
  'offers_nav', 'Offers',
  'passes_nav', 'Passes',
  'report_nav', 'Report',
  'list_nav', 'Cup campaigns',
  'overview_title', 'Overview',
  'pick_cup_label', 'Cup',
  'pick_cup_placeholder', 'Select a cup',
  'pick_cup_blurb', 'Create a cup first, then set campaign branding, points, offers, and passes here.',
  'row_actions_label', 'Actions',
  'view_action', 'View',
  'edit_action', 'Edit',
  'turn_on_action', 'Turn on',
  'turn_off_action', 'Turn off',
  'delete_campaign_action', 'Delete',
  'delete_campaign_confirm', 'Delete this cup campaign? The cup itself stays. Offers, passes, and campaign points for this cup are removed.',
  'turn_on_confirm', 'Turn this cup campaign on?',
  'turn_off_confirm', 'Turn this cup campaign off? Players will stop earning and claiming on this cup.',
  'campaign_deleted', 'Campaign deleted',
  'campaign_turned_on', 'Campaign turned on',
  'campaign_turned_off', 'Campaign turned off',
  'err_campaign_in_use', 'This campaign already has redeemed passes. Turn it off instead of deleting it.',
  'cancel_action', 'Cancel',
  'host_campaigns_blurb', 'Create a cup, then use Setup and Offers for that cup. The cup does not need to be finished first.'
) || COALESCE(value, '{}'::jsonb),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';

-- Pending button copy for campaign mutations. Defaults only: existing values win.
UPDATE platform_settings
SET value = jsonb_build_object(
  'save_pending', 'Saving',
  'claim_pending', 'Claiming',
  'social_save_pending', 'Saving',
  'social_remove_pending', 'Removing',
  'social_open_pending', 'Opening',
  'social_claim_pending', 'Claiming',
  'adjust_pending', 'Adjusting',
  'expire_pending', 'Expiring',
  'reverse_pending', 'Reversing',
  'delete_pending', 'Deleting',
  'turn_on_pending', 'Turning on',
  'turn_off_pending', 'Turning off',
  'door_rotate_pending', 'Rotating'
) || COALESCE(value, '{}'::jsonb),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';

-- Hosting rail and Flutter bottom nav: one Cup campaigns parent with the same child pages.
UPDATE platform_settings
SET value = jsonb_set(
  jsonb_set(
    value,
    '{events}',
    (
      SELECT COALESCE(jsonb_agg(next_elem ORDER BY ord), '[]'::jsonb)
      FROM (
        SELECT
          CASE
            WHEN elem->>'route_key' = 'events_campaigns' THEN
              elem || jsonb_build_object(
                'title', COALESCE(NULLIF(elem->>'title', ''), COALESCE(NULLIF((SELECT value->>'campaigns_parent_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Cup campaigns')),
                'href', COALESCE(NULLIF(elem->>'href', ''), '/events/campaigns'),
                'children', COALESCE(elem->'children', jsonb_build_array(
                  jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'overview_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Overview'), 'href', '/events/campaigns/overview', 'route_key', 'events_campaigns_overview'),
                  jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'setup_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Setup'), 'href', '/events/campaigns/setup', 'route_key', 'events_campaigns_setup'),
                  jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'offers_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Offers'), 'href', '/events/campaigns/offers', 'route_key', 'events_campaigns_offers'),
                  jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'passes_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Passes'), 'href', '/events/campaigns/passes', 'route_key', 'events_campaigns_passes'),
                  jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'report_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Report'), 'href', '/events/campaigns/report', 'route_key', 'events_campaigns_report'),
                  jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'list_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Cup campaigns'), 'href', '/events/campaigns', 'route_key', 'events_campaigns_list'),
                  jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'redeem_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Redeem pass'), 'href', '/events/redeem', 'route_key', 'events_redeem')
                ))
              )
            ELSE elem
          END AS next_elem,
          ordinality AS ord
        FROM jsonb_array_elements(COALESCE(value->'events', '[]'::jsonb)) WITH ORDINALITY AS t(elem, ordinality)
      ) s
    )
  ),
  '{bottom_nav,events}',
  (
    SELECT COALESCE(jsonb_agg(next_elem ORDER BY ord), '[]'::jsonb)
    FROM (
      SELECT
        CASE
          WHEN elem->>'route_key' = 'events_campaigns' THEN
            elem || jsonb_build_object(
              'title', COALESCE(NULLIF(elem->>'title', ''), COALESCE(NULLIF((SELECT value->>'campaigns_parent_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Cup campaigns')),
              'href', COALESCE(NULLIF(elem->>'href', ''), '/events/campaigns'),
              'children', COALESCE(elem->'children', jsonb_build_array(
                jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'overview_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Overview'), 'href', '/events/campaigns/overview', 'route_key', 'events_campaigns_overview'),
                jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'setup_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Setup'), 'href', '/events/campaigns/setup', 'route_key', 'events_campaigns_setup'),
                jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'offers_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Offers'), 'href', '/events/campaigns/offers', 'route_key', 'events_campaigns_offers'),
                jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'passes_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Passes'), 'href', '/events/campaigns/passes', 'route_key', 'events_campaigns_passes'),
                jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'report_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Report'), 'href', '/events/campaigns/report', 'route_key', 'events_campaigns_report'),
                jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'list_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Cup campaigns'), 'href', '/events/campaigns', 'route_key', 'events_campaigns_list'),
                jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'redeem_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Redeem pass'), 'href', '/events/redeem', 'route_key', 'events_redeem')
              ))
            )
          ELSE elem
        END AS next_elem,
        ordinality AS ord
      FROM jsonb_array_elements(COALESCE(value->'bottom_nav'->'events', '[]'::jsonb)) WITH ORDINALITY AS t(elem, ordinality)
    ) s
  )
),
updated_at = NOW()
WHERE key = 'client_nav';

-- Console: move campaign leaves out of Competition into their own parent.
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
            WHERE it->>'id' IN ('cup-campaigns', 'cup-campaigns-redeem', 'cup-campaigns-settings')
               OR it->>'href' IN ('/cup-campaigns', '/cup-campaigns/redeem', '/cup-campaigns/settings')
          ) AND COALESCE(sec->>'id', '') IS DISTINCT FROM 'cup-campaigns' THEN
            jsonb_set(
              sec,
              '{items}',
              (
                SELECT COALESCE(jsonb_agg(item ORDER BY ord), '[]'::jsonb)
                FROM jsonb_array_elements(COALESCE(sec->'items', '[]'::jsonb)) WITH ORDINALITY AS src(item, ord)
                WHERE item->>'id' NOT IN (
                  'cup-campaigns',
                  'cup-campaigns-redeem',
                  'cup-campaigns-settings',
                  'cup-campaigns-overview',
                  'cup-campaigns-setup',
                  'cup-campaigns-offers',
                  'cup-campaigns-passes',
                  'cup-campaigns-report'
                )
                  AND item->>'href' NOT IN (
                    '/cup-campaigns',
                    '/cup-campaigns/redeem',
                    '/cup-campaigns/settings',
                    '/cup-campaigns/overview',
                    '/cup-campaigns/setup',
                    '/cup-campaigns/offers',
                    '/cup-campaigns/passes',
                    '/cup-campaigns/report'
                  )
              )
            )
          ELSE sec
        END AS sec_out,
        ordinality AS sec_ord
      FROM jsonb_array_elements(COALESCE(value->'sections', '[]'::jsonb)) WITH ORDINALITY AS src(sec, ordinality)
    ) cleaned
  )
),
updated_at = NOW()
WHERE key = 'console_nav';

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{sections}',
  COALESCE(value->'sections', '[]'::jsonb) || CASE
    WHEN EXISTS (
      SELECT 1
      FROM jsonb_array_elements(COALESCE(value->'sections', '[]'::jsonb)) s
      WHERE s->>'id' = 'cup-campaigns'
    ) THEN '[]'::jsonb
    ELSE jsonb_build_array(jsonb_build_object(
      'id', 'cup-campaigns',
      'label', COALESCE(NULLIF((SELECT value->>'campaigns_parent_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Cup campaigns'),
      'items', jsonb_build_array(
        jsonb_build_object('id', 'cup-campaigns-overview', 'label', COALESCE(NULLIF((SELECT value->>'overview_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Overview'), 'href', '/cup-campaigns/overview'),
        jsonb_build_object('id', 'cup-campaigns-setup', 'label', COALESCE(NULLIF((SELECT value->>'setup_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Setup'), 'href', '/cup-campaigns/setup'),
        jsonb_build_object('id', 'cup-campaigns-offers', 'label', COALESCE(NULLIF((SELECT value->>'offers_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Offers'), 'href', '/cup-campaigns/offers'),
        jsonb_build_object('id', 'cup-campaigns-passes', 'label', COALESCE(NULLIF((SELECT value->>'passes_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Passes'), 'href', '/cup-campaigns/passes'),
        jsonb_build_object('id', 'cup-campaigns-report', 'label', COALESCE(NULLIF((SELECT value->>'report_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Report'), 'href', '/cup-campaigns/report'),
        jsonb_build_object('id', 'cup-campaigns', 'label', COALESCE(NULLIF((SELECT value->>'list_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Cup campaigns'), 'href', '/cup-campaigns'),
        jsonb_build_object('id', 'cup-campaigns-redeem', 'label', COALESCE(NULLIF((SELECT value->>'redeem_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Redeem pass'), 'href', '/cup-campaigns/redeem'),
        jsonb_build_object('id', 'cup-campaigns-settings', 'label', COALESCE(NULLIF((SELECT value->>'settings_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Campaign settings'), 'href', '/cup-campaigns/settings')
      )
    ))
  END
),
updated_at = NOW()
WHERE key = 'console_nav';

UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{modules}',
  (
    SELECT COALESCE(jsonb_agg(elem ORDER BY ord), '[]'::jsonb)
    FROM (
      SELECT elem, ordinality AS ord
      FROM jsonb_array_elements(COALESCE(value->'modules', '[]'::jsonb)) WITH ORDINALITY AS src(elem, ordinality)
      WHERE elem->>'href' NOT IN (
        '/cup-campaigns',
        '/cup-campaigns/redeem',
        '/cup-campaigns/settings',
        '/cup-campaigns/overview',
        '/cup-campaigns/setup',
        '/cup-campaigns/offers',
        '/cup-campaigns/passes',
        '/cup-campaigns/report'
      )
      UNION ALL
      SELECT jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'overview_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Overview'), 'href', '/cup-campaigns/overview', 'body', 'Cup campaign totals for the selected cup.'), 1001
      UNION ALL
      SELECT jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'setup_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Setup'), 'href', '/cup-campaigns/setup', 'body', 'Branding, points, and campaign on or off for one cup.'), 1002
      UNION ALL
      SELECT jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'offers_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Offers'), 'href', '/cup-campaigns/offers', 'body', 'Prepare cup offers and flash points.'), 1003
      UNION ALL
      SELECT jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'passes_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Passes'), 'href', '/cup-campaigns/passes', 'body', 'Review unlocked cup offer passes.'), 1004
      UNION ALL
      SELECT jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'report_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Report'), 'href', '/cup-campaigns/report', 'body', 'Members, invites, and campaign ledger.'), 1005
      UNION ALL
      SELECT jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'list_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Cup campaigns'), 'href', '/cup-campaigns', 'body', 'All cups and campaign status.'), 1006
      UNION ALL
      SELECT jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'redeem_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Redeem pass'), 'href', '/cup-campaigns/redeem', 'body', 'Scan or type a player pass QR, verify once, and review recent redemptions.'), 1007
      UNION ALL
      SELECT jsonb_build_object('title', COALESCE(NULLIF((SELECT value->>'settings_nav' FROM platform_settings WHERE key = 'cup_campaign_chrome'), ''), 'Campaign settings'), 'href', '/cup-campaigns/settings', 'body', 'Pass code length, QR filename prefix, and prize commission percents.'), 1008
    ) t(elem, ord)
  )
),
updated_at = NOW()
WHERE key = 'console_nav';
