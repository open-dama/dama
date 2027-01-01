-- Helper descriptions under campaign form fields, Smart Menu field-hint parity.
-- Defaults only: existing values win. No em dashes.
-- jsonb_build_object allows at most 100 arguments, so defaults are applied in parts.

UPDATE platform_settings
SET value = jsonb_build_object(
  'setup_enabled_blurb', 'Turn this on so players on this cup can earn points, claim offers, and redeem passes.',
  'sponsor_name_blurb', 'Business or brand name players see on this cup campaign.',
  'sponsor_logo_blurb', 'Logo shown with the sponsor message on this cup.',
  'sponsor_message_blurb', 'Short message players see from the sponsor.',
  'post_game_note_blurb', 'Note players see after a match on this cup.',
  'points_enabled_blurb', 'Turn this on to award cup points for play, invites, and related actions.',
  'points_name_blurb', 'Name of the points players collect on this cup.',
  'points_symbol_blurb', 'Short symbol shown next to point totals.',
  'points_per_win_blurb', 'Points awarded when a player wins a match that meets the rules.',
  'points_for_finish_blurb', 'Points awarded for finishing a match, even without a win.',
  'points_for_invite_blurb', 'Points awarded when an invited player joins this cup.',
  'min_moves_blurb', 'Minimum moves required before a match can award points. Leave empty for no minimum.',
  'daily_win_cap_blurb', 'Maximum wins that can award points in one day. Leave empty for no limit.',
  'same_opponent_cap_blurb', 'Maximum times points can be earned against the same opponent. Leave empty for no limit.',
  'daily_points_cap_blurb', 'Maximum points a player can earn on this cup in one day. Leave empty for no limit.',
  'lifetime_points_cap_blurb', 'Maximum points a player can earn on this cup overall. Leave empty for no limit.',
  'claim_cap_blurb', 'Maximum offers one player can claim on this cup. Leave empty for no limit.',
  'welcome_back_blurb', 'Turn this on to boost points when a player returns after idle days.',
  'welcome_back_idle_blurb', 'Days a player must be away before the welcome-back boost applies.',
  'welcome_back_multiplier_blurb', 'Point multiplier applied after the idle days. Use a value above 1.'
) || COALESCE(value, '{}'::jsonb),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';

UPDATE platform_settings
SET value = jsonb_build_object(
  'offer_title_blurb', 'Name players see when this offer is available.',
  'offer_description_blurb', 'What the player gets and any conditions for claiming.',
  'offer_type_blurb', 'Choose how the offer discounts or rewards the player.',
  'offer_milestone_blurb', 'Wins needed before this offer unlocks. Leave empty if a points cost is enough.',
  'offer_points_cost_blurb', 'Points the player spends to claim this offer. Leave empty if a win milestone is enough.',
  'offer_percent_blurb', 'Percent off, from 1 to 100, when the offer type is percent off.',
  'offer_amount_blurb', 'Fixed amount off when the offer type is fixed off.',
  'offer_min_spend_blurb', 'Minimum spend required before this offer can be used.',
  'offer_cap_blurb', 'Maximum times this offer can be claimed in total. Leave empty for no limit.',
  'offer_note_blurb', 'What the player should know when redeeming the pass.',
  'offer_once_blurb', 'When on, each player can claim this offer only once.',
  'offer_active_blurb', 'Turn off to hide this offer from players without deleting it.',
  'flash_name_blurb', 'Name hosts and players see for this points boost.',
  'flash_multiplier_blurb', 'Multiplies points earned while this flash is active. Use 2 for double points.',
  'flash_start_blurb', 'When this flash starts. Leave empty to start immediately.',
  'flash_end_blurb', 'When this flash ends. Leave empty for no end time.',
  'flash_weekdays_blurb', 'Repeat on the selected days. Leave every day unselected to run on any day in the time window.',
  'flash_active_blurb', 'Turn off to pause this flash without deleting it.'
) || COALESCE(value, '{}'::jsonb),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';

UPDATE platform_settings
SET value = jsonb_build_object(
  'social_platform_blurb', 'Platform key used to track the follow, such as instagram.',
  'social_name_blurb', 'Name players see on the follow and earn list.',
  'social_icon_blurb', 'Detected automatically from the platform name and profile URL.',
  'social_url_blurb', 'Public profile URL players open to follow.',
  'social_points_blurb', 'Points a player earns after following this page.',
  'social_active_blurb', 'Turn off to hide this page from players without removing it.',
  'adjust_user_blurb', 'Search a campaign player by username, then select them.',
  'adjust_delta_blurb', 'Points to add or subtract. Use a negative number to deduct.',
  'adjust_reason_blurb', 'Why the points are changing. This is stored with the adjustment.',
  'reverse_reason_blurb', 'Why this redemption is being reversed.',
  'redeem_code_blurb', 'Enter or scan the pass code the player shows.',
  'search_blurb', 'Filter this list by cup, player, or other visible text.',
  'search_passes_blurb', 'Filter passes by code, player, or cup.',
  'col_status_blurb', 'Show all rows, or only the selected status.',
  'settings_pass_length_blurb', 'Number of characters in each pass code. Use 8 or more.',
  'settings_pass_alphabet_blurb', 'Characters used when generating pass codes.',
  'settings_pass_group_blurb', 'How many characters to group when showing a pass code.',
  'settings_qr_prefix_blurb', 'Prefix used in downloaded QR image file names.',
  'settings_community_commission_blurb', 'Commission percent for community cup prize payouts, from 0 to 100.',
  'settings_official_commission_blurb', 'Commission percent for official cup prize payouts, from 0 to 100.'
) || COALESCE(value, '{}'::jsonb),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';
