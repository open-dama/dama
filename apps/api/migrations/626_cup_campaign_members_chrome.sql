-- Campaign member and invite labels for the host and admin workspace.
-- Existing cups, wallets, prizes, and Arena cash stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'members_title', 'Members',
  'invites_title', 'Invites',
  'member_wins_label', 'Wins',
  'member_points_label', 'Points',
  'tab_setup', 'Setup',
  'tab_offers', 'Offers',
  'tab_passes', 'Passes',
  'tab_report', 'Report'
),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';
