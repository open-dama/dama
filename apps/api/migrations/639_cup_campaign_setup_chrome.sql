-- Campaign setup chrome: logo upload, official sponsor payer, templates,
-- offer expiry duration units, and offer/flash edit and delete copy.
-- Adds expiry_minutes so hosts can set hours, days, weeks, or months.
-- Existing cups, wallets, prizes, Arena cash, and join QR stay unchanged.
-- Defaults only: existing chrome values win, so operator edits survive a re-run.
-- No em dashes.

ALTER TABLE cup_campaign_offers
  ADD COLUMN IF NOT EXISTS expiry_minutes int;

UPDATE cup_campaign_offers
SET expiry_minutes = expiry_days * 1440
WHERE expiry_minutes IS NULL
  AND expiry_days IS NOT NULL
  AND expiry_days > 0;

UPDATE platform_settings
SET value = jsonb_build_object(
  'sponsor_logo_label', 'Sponsor logo',
  'sponsor_user_label', 'Paying sponsor account',
  'sponsor_user_placeholder', 'Search by username or email',
  'sponsor_user_blurb', 'Optional. Choose the account that pays this official tournament prize. Leave empty when the platform funds the prize.',
  'sponsor_user_clear', 'Clear account',
  'sponsor_user_empty', 'No matching accounts.',
  'sponsor_message_template', 'Thank you for playing this cup. Win matches, earn rewards, and unlock this sponsor offer when you meet the posted rule.',
  'post_game_note_template', 'Thanks for playing. Open your cup offers to claim any reward you unlocked in this match.',
  'offer_expiry_none', 'No expiry',
  'offer_expiry_length_placeholder', '7',
  'offer_expiry_unit_label', 'Unit',
  'offer_expiry_unit_hours', 'Hours',
  'offer_expiry_unit_days', 'Days',
  'offer_expiry_unit_weeks', 'Weeks',
  'offer_expiry_unit_months', 'Months',
  'offer_expiry_blurb', 'The pass stays valid for this length after the player claims it. Leave the length empty for no expiry.',
  'edit_action', 'Edit',
  'delete_action', 'Delete',
  'cancel_action', 'Cancel',
  'offer_delete_confirm', 'Delete this offer? Players who already claimed it keep their pass.',
  'flash_delete_confirm', 'Delete this flash hours rule?',
  'err_offer_in_use', 'This offer already has claimed passes. Turn it off instead of deleting it.',
  'setup_offers_blurb', 'Save offers and flash hours here, then turn the campaign on when you are ready.',
  'flags_settings_blurb', 'Campaign and prize commission switches live on Feature flags.',
  'flags_open_action', 'Open feature flags',
  'host_campaigns_blurb', 'Open a cup to set branding, points, offers, and redeem. Offers can be prepared before the campaign is turned on.'
) || COALESCE(value, '{}'::jsonb),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';

UPDATE platform_settings
SET value = value
  || CASE
    WHEN COALESCE(value->>'sponsor_logo_label', '') IN ('', 'Sponsor logo URL')
      THEN jsonb_build_object('sponsor_logo_label', 'Sponsor logo')
    ELSE '{}'::jsonb
  END
  || CASE
    WHEN COALESCE(value->>'sponsor_user_label', '') IN ('', 'Sponsor account')
      THEN jsonb_build_object('sponsor_user_label', 'Paying sponsor account')
    ELSE '{}'::jsonb
  END
  || CASE
    WHEN COALESCE(value->>'host_campaigns_blurb', '') IN (
      '',
      'Open a cup campaign to set offers, then redeem player passes.'
    )
      THEN jsonb_build_object(
        'host_campaigns_blurb',
        'Open a cup to set branding, points, offers, and redeem. Offers can be prepared before the campaign is turned on.'
      )
    ELSE '{}'::jsonb
  END,
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';
