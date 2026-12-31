-- Chrome copy for host door QR, social follow points, and identity protections.
-- Defaults only: existing values win. No em dashes.
-- jsonb_build_object allows at most 100 arguments, so defaults are applied in two updates.

UPDATE platform_settings
SET value = jsonb_build_object(
  'door_title', 'Host door QR',
  'door_blurb', 'Print this once. The same code opens this host current public cups. Private cups stay hidden until a player has already joined a private cup of this host.',
  'door_official_title', 'Official door QR',
  'door_official_blurb', 'Print or share this once. The same code opens current public Official cups. Private Official cups stay hidden until a player has already joined a private Official cup.',
  'door_download', 'Download door QR',
  'door_copy', 'Copy door link',
  'door_rotate', 'Rotate door QR',
  'door_rotate_confirm', 'Rotate this door QR? Printed copies of the old code will stop working.',
  'door_rotated', 'Door QR rotated',
  'door_copied', 'Door link copied',
  'door_scan_title', 'Host door',
  'door_official_scan_title', 'Official cups',
  'door_sign_in', 'Sign in to see the cups you can join',
  'door_one_public', 'Opening the open cup',
  'door_list_title', 'Open cups',
  'door_none', 'No open cup right now',
  'door_none_blurb', 'This door still works. Come back when a new cup is open.',
  'door_private_badge', 'Private',
  'door_public_badge', 'Public',
  'door_open_cup', 'Open cup',
  'door_invalid', 'This door QR is no longer valid',
  'same_opponent_protect_blurb', 'Same opponent cap also counts linked devices, accounts, and nearby identity signals, so extra accounts cannot farm the cap.'
) || COALESCE(value, '{}'::jsonb),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';

UPDATE platform_settings
SET value = jsonb_build_object(
  'social_setup_title', 'Social media',
  'social_setup_blurb', 'Add each social page and the points a player earns after following. Players can claim each platform once.',
  'social_add', 'Add social media',
  'social_save', 'Save social media',
  'social_remove', 'Remove',
  'social_platform_label', 'Platform',
  'social_platform_placeholder', 'e.g. Instagram',
  'social_name_label', 'Display name',
  'social_name_placeholder', 'e.g. Cafe Instagram',
  'social_url_label', 'Profile URL',
  'social_url_placeholder', 'https://instagram.com/yourpage',
  'social_points_label', 'Points for follow',
  'social_points_placeholder', 'e.g. 5',
  'social_active_label', 'Active',
  'social_empty', 'No social media added yet',
  'social_player_title', 'Follow and earn',
  'social_player_blurb', 'Open each page, wait, then claim points. Each platform can be claimed once.',
  'social_open', 'Open',
  'social_claim', 'Claim points',
  'social_claimed', 'Claimed',
  'social_ready', 'Ready to claim',
  'social_away', 'Visiting',
  'social_wait', 'Keep the page open, then return to claim',
  'social_saved', 'Social media saved',
  'err_social_invalid', 'Enter a platform, name, URL, and points',
  'err_social_claimed', 'This account or device already claimed this social reward',
  'err_social_owner', 'The host cannot claim social rewards on this cup',
  'err_social_wait', 'Open the social page and wait before claiming',
  'err_social_identity', 'Could not verify this device',
  'err_door_forbidden', 'This door is not available'
) || COALESCE(value, '{}'::jsonb),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';
