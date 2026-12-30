-- Finish leftover campaign chrome after logo upload, duration expiry, and draft offers.
-- Rewrites only the old seeded strings, so later operator edits survive a re-run.
-- Existing cups, wallets, prizes, Arena cash, and join QR stay unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = value
  || CASE
    WHEN COALESCE(value->>'offer_expiry_label', '') IN ('', 'Expiry days')
      THEN jsonb_build_object('offer_expiry_label', 'Expiry')
    ELSE '{}'::jsonb
  END
  || CASE
    WHEN COALESCE(value->>'sponsor_logo_placeholder', '') IN ('', 'https://example.com/logo.png')
      THEN jsonb_build_object('sponsor_logo_placeholder', '')
    ELSE '{}'::jsonb
  END
  || CASE
    WHEN COALESCE(value->>'err_campaign_off', '') IN ('', 'Turn the campaign on before saving offers.')
      THEN jsonb_build_object('err_campaign_off', 'Cup campaigns are turned off.')
    ELSE '{}'::jsonb
  END
  || CASE
    WHEN COALESCE(value->>'offer_delete_confirm', '') IN (
      '',
      'Delete this offer? Players who already claimed it keep their pass.'
    )
      THEN jsonb_build_object(
        'offer_delete_confirm',
        'Delete this offer? Offers with claimed passes cannot be deleted. Turn the offer off instead.'
      )
    ELSE '{}'::jsonb
  END,
updated_at = NOW()
WHERE key = 'cup_campaign_chrome';
