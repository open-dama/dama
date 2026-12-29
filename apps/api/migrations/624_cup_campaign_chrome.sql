-- Campaign copy lives in its own chrome document so existing cup chrome stays intact.
-- No em dashes.

INSERT INTO platform_settings (key, value)
VALUES (
  'cup_campaign_chrome',
  '{
    "unavailable": "Cup campaign is unavailable right now.",
    "card_title": "Cup offers",
    "card_blurb": "Play this cup, unlock a unique pass, and redeem it with the sponsor.",
    "lobby_title": "Sponsor campaign",
    "progress_fmt": "{done} of {need} wins until {offer}",
    "progress_ready": "Offer ready to claim",
    "points_fmt": "{balance} {symbol}",
    "points_per_win_fmt": "{points} {symbol} per win",
    "almost_there_fmt": "{left} {symbol} until {offer}",
    "view_offers": "View offers",
    "view_passes": "My passes",
    "claim_action": "Claim",
    "need_wins_fmt": "Need {need} wins",
    "need_points_fmt": "Need {need} {symbol}",
    "signin_required": "Sign in to see this cup campaign.",
    "campaign_off": "This cup has no sponsor campaign.",
    "empty_offers": "No offers are open on this cup yet.",
    "empty_passes": "You have no passes on this cup yet.",
    "pass_active": "Active",
    "pass_used": "Used",
    "pass_expired": "Expired",
    "show_qr": "Show QR",
    "copy_code": "Copy code",
    "copied": "Code copied",
    "expires_fmt": "Expires {date}",
    "no_expiry": "No expiry",
    "redeem_title": "Redeem pass",
    "redeem_lookup": "Look up",
    "redeem_confirm": "Mark used",
    "redeem_code_label": "Pass code",
    "redeem_used": "This pass is already used.",
    "redeem_expired": "This pass has expired.",
    "redeem_missing": "Pass not found.",
    "redeem_ok": "Pass marked used.",
    "setup_title": "Campaign setup",
    "setup_enabled": "Campaign on",
    "offers_title": "Offers",
    "passes_title": "Passes",
    "insights_title": "Campaign report",
    "kpi_joined": "Joined",
    "kpi_played": "Played",
    "kpi_unlocked": "Offers unlocked",
    "kpi_redeemed": "Offers redeemed",
    "kpi_leads": "Leads",
    "kpi_customers": "Customers",
    "save_action": "Save",
    "saved": "Campaign saved",
    "save_failed": "Could not save campaign",
    "adjust_reason_label": "Reason",
    "adjust_action": "Adjust points",
    "flash_title": "Flash hours",
    "welcome_back_label": "Welcome back",
    "prize_quote_prize": "Prize",
    "prize_quote_commission_fmt": "Platform commission {percent}%",
    "prize_quote_pay": "You pay",
    "prize_quote_players": "Players receive",
    "wallet_passes_title": "Offer wallet",
    "wallet_passes_blurb": "Sponsor passes stay separate from your cash wallet.",
    "invite_title": "Invite friends",
    "invite_blurb": "Share this cup link. A friend who joins can earn invite points on this campaign.",
    "post_game_unlocked": "You unlocked a cup offer.",
    "host_nav": "Campaign",
    "admin_nav": "Cup campaigns",
    "lookup_title": "Pass lookup",
    "err_campaign_off": "Turn the campaign on before saving offers.",
    "err_offer_invalid": "Check the offer title, type, and unlock rule.",
    "err_claim_locked": "This offer is not unlocked yet.",
    "err_claim_cap": "This offer has reached its cap.",
    "err_claim_once": "You already claimed this offer.",
    "err_points": "Not enough campaign points.",
    "err_forbidden": "You cannot manage this campaign.",
    "err_code": "Enter a pass code.",
    "sponsor_name_label": "Sponsor name",
    "sponsor_logo_label": "Sponsor logo URL",
    "sponsor_user_label": "Sponsor account",
    "sponsor_message_label": "Sponsor message",
    "post_game_note_label": "Post-game note",
    "points_enabled_label": "Points on",
    "points_name_label": "Points name",
    "points_symbol_label": "Points symbol",
    "points_per_win_label": "Points per win",
    "points_for_finish_label": "Points for finish",
    "points_for_invite_label": "Points for invite",
    "min_moves_label": "Minimum moves",
    "daily_win_cap_label": "Daily win cap",
    "same_opponent_cap_label": "Same opponent cap",
    "daily_points_cap_label": "Daily points cap",
    "lifetime_points_cap_label": "Lifetime points cap",
    "claim_cap_label": "Claim cap per player",
    "welcome_back_idle_label": "Welcome back idle days",
    "welcome_back_multiplier_label": "Welcome back multiplier",
    "offer_title_label": "Offer title",
    "offer_type_label": "Offer type",
    "offer_type_percent": "Percent off",
    "offer_type_fixed": "Fixed amount off",
    "offer_type_free": "Free item",
    "offer_type_perk": "Perk",
    "offer_percent_label": "Percent off",
    "offer_amount_label": "Amount off",
    "offer_min_spend_label": "Minimum spend",
    "offer_points_cost_label": "Points cost",
    "offer_milestone_label": "Wins to unlock",
    "offer_expiry_label": "Expiry days",
    "offer_cap_label": "Total pass cap",
    "offer_note_label": "Claim note",
    "flash_name_label": "Flash title",
    "flash_multiplier_label": "Flash multiplier",
    "adjust_user_label": "Player account",
    "adjust_delta_label": "Points change",
    "settings_pass_length": "Pass code length",
    "settings_pass_alphabet": "Pass code alphabet",
    "settings_pass_group": "Pass code group size",
    "settings_qr_prefix": "Pass QR filename prefix",
    "settings_community_commission": "Community prize commission percent",
    "settings_official_commission": "Official prize commission percent",
    "invite_copy": "Copy invite link",
    "open_campaign": "Open campaign",
    "err_prize_hold": "The sponsor wallet cannot cover the prize and commission.",
    "offer_once_label": "One claim per player"
  }'::jsonb
)
ON CONFLICT (key) DO NOTHING;

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'err_prize_hold', 'The sponsor wallet cannot cover the prize and commission.',
  'offer_once_label', 'One claim per player'
),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'list_kind_prize_commission_hold', 'Prize commission hold',
  'list_kind_prize_commission_release', 'Prize commission release',
  'list_kind_prize_commission_capture', 'Prize commission capture'
),
updated_at = NOW()
WHERE key = 'wallet_chrome';

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{payments}',
  COALESCE(value->'payments', '{}'::jsonb) || jsonb_build_object(
    'txn_kind_prize_commission_hold', 'Prize commission hold',
    'txn_kind_prize_commission_release', 'Prize commission release',
    'txn_kind_prize_commission_capture', 'Prize commission capture'
  )
),
updated_at = NOW()
WHERE key = 'admin_console_chrome';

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
          WHERE it->>'href' IN ('/tournaments', '/events', '/arena-win-rewards')
             OR it->>'id' IN ('tournaments', 'events', 'arena-win-rewards')
        ) THEN
          jsonb_set(
            sec,
            '{items}',
            (
              SELECT COALESCE(jsonb_agg(item), '[]'::jsonb)
              FROM (
                SELECT item
                FROM jsonb_array_elements(COALESCE(sec->'items', '[]'::jsonb)) AS item
                WHERE item->>'id' IS DISTINCT FROM 'cup-campaigns'
                  AND item->>'href' IS DISTINCT FROM '/cup-campaigns'
                UNION ALL
                SELECT jsonb_build_object(
                  'id', 'cup-campaigns',
                  'label', 'Cup campaigns',
                  'href', '/cup-campaigns'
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
      WHERE elem->>'href' IS DISTINCT FROM '/cup-campaigns'
      UNION ALL
      SELECT jsonb_build_object(
        'title', 'Cup campaigns',
        'href', '/cup-campaigns',
        'body', 'Sponsor campaigns, unique passes, redeem lookup, and prize commission settings.'
      )
    ) t(elem)
  )
),
updated_at = NOW()
WHERE key = 'console_nav';

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'open_campaign', 'Open campaign'
),
updated_at = NOW()
WHERE key = 'tournament_chrome';

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'open_campaign', 'Open campaign'
),
updated_at = NOW()
WHERE key = 'events_admin_chrome';
