-- Replace leftover raw account-ID placeholders with username search copy.
-- Sponsor payer and points adjust should pick a real player account.
-- Defaults only rewrite the old seeded strings, so operator edits survive.
-- Existing cups, wallets, prizes, Arena cash, and join QR stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = jsonb_build_object(
  'sponsor_user_placeholder', 'Search by username or email',
  'adjust_user_placeholder', 'Search by username',
  'adjust_user_empty', 'No matching players.',
  'adjust_user_clear', 'Clear player'
) || COALESCE(value, '{}'::jsonb),
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';

UPDATE platform_settings
SET value = value
  || CASE
    WHEN COALESCE(value->>'sponsor_user_placeholder', '') IN ('', 'Sponsor account user ID')
      THEN jsonb_build_object('sponsor_user_placeholder', 'Search by username or email')
    ELSE '{}'::jsonb
  END
  || CASE
    WHEN COALESCE(value->>'adjust_user_placeholder', '') IN ('', 'Player user ID')
      THEN jsonb_build_object('adjust_user_placeholder', 'Search by username')
    ELSE '{}'::jsonb
  END
  || CASE
    WHEN COALESCE(value->>'adjust_user_empty', '') = ''
      THEN jsonb_build_object('adjust_user_empty', 'No matching players.')
    ELSE '{}'::jsonb
  END
  || CASE
    WHEN COALESCE(value->>'adjust_user_clear', '') = ''
      THEN jsonb_build_object('adjust_user_clear', 'Clear player')
    ELSE '{}'::jsonb
  END,
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';
