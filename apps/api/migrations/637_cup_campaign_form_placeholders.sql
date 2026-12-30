-- Placeholder copy for campaign, offer, flash, pass, and settings form fields.
-- Defaults only: existing values win, so operator edits survive every re-run.
-- Chrome copy only. Existing cups, wallets, prizes, and Arena cash stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = jsonb_build_object(
  'sponsor_name_placeholder', 'Business or brand name',
  'sponsor_logo_placeholder', 'https://example.com/logo.png',
  'sponsor_user_placeholder', 'Sponsor account user ID',
  'sponsor_message_placeholder', 'Short message players see from the sponsor',
  'post_game_note_placeholder', 'Note players see after a match',
  'points_name_placeholder', 'e.g. Cup points',
  'points_symbol_placeholder', 'e.g. CP',
  'points_per_win_placeholder', 'e.g. 10',
  'points_for_finish_placeholder', 'e.g. 2',
  'points_for_invite_placeholder', 'e.g. 5',
  'min_moves_placeholder', 'Empty means no minimum',
  'daily_win_cap_placeholder', 'Empty means no limit',
  'same_opponent_cap_placeholder', 'Empty means no limit',
  'daily_points_cap_placeholder', 'Empty means no limit',
  'lifetime_points_cap_placeholder', 'Empty means no limit',
  'claim_cap_placeholder', 'Empty means no limit',
  'welcome_back_idle_placeholder', 'e.g. 7',
  'welcome_back_multiplier_placeholder', 'Above 1, e.g. 1.5'
) || jsonb_build_object(
  'offer_title_placeholder', 'e.g. 10% off any coffee',
  'offer_description_placeholder', 'What the player gets and any conditions',
  'offer_type_placeholder', 'Select an offer type',
  'offer_milestone_placeholder', 'e.g. 3',
  'offer_points_cost_placeholder', 'e.g. 50',
  'offer_percent_placeholder', '1 to 100',
  'offer_amount_placeholder', 'e.g. 25',
  'offer_min_spend_placeholder', 'e.g. 100',
  'offer_expiry_placeholder', 'Empty means no expiry',
  'offer_cap_placeholder', 'Empty means no limit',
  'offer_note_placeholder', 'What the player should know when redeeming',
  'flash_name_placeholder', 'e.g. Weekend double points',
  'flash_multiplier_placeholder', 'e.g. 2',
  'flash_start_placeholder', 'mm/dd/yyyy --:-- --',
  'flash_end_placeholder', 'mm/dd/yyyy --:-- --',
  'flash_clear_action', 'Clear'
) || jsonb_build_object(
  'adjust_user_placeholder', 'Player user ID',
  'adjust_delta_placeholder', 'e.g. 10 or -10',
  'adjust_reason_placeholder', 'Why are the points changing?',
  'reverse_reason_placeholder', 'Why is this redemption being reversed?',
  'redeem_code_placeholder', 'Enter the pass code',
  'settings_pass_length_placeholder', '8 or more',
  'settings_pass_alphabet_placeholder', 'Characters used in pass codes',
  'settings_pass_group_placeholder', 'e.g. 4',
  'settings_qr_prefix_placeholder', 'QR image file name prefix',
  'settings_community_commission_placeholder', '0 to 100',
  'settings_official_commission_placeholder', '0 to 100'
) || COALESCE(value, '{}'::jsonb),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';
