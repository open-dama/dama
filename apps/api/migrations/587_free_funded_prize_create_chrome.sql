-- Free cup cash prize create copy.
-- Paid prize blurbs stay unchanged. Free funded create uses these keys instead.
-- Labels only. Does not change flag on/off or money rules.

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'free_funded_prize_display_blurb',
    COALESCE(
      NULLIF(trim(value->>'free_funded_prize_display_blurb'), ''),
      'Shows the locked guaranteed prize on the cup card. Host fee is not included.'
    ),
  'free_funded_prize_guarantee_label',
    COALESCE(
      NULLIF(trim(value->>'free_funded_prize_guarantee_label'), ''),
      'Guaranteed prize'
    ),
  'free_funded_prize_guarantee_blurb',
    COALESCE(
      NULLIF(trim(value->>'free_funded_prize_guarantee_blurb'), ''),
      'Required for this free cup. Held from your wallet at create. Released if you cancel before start. Start commits it to the pot. Reopen re-holds from your wallet.'
    )
),
updated_at = NOW()
WHERE key = 'events_organizer_chrome';

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'free_funded_prize_display_blurb',
    COALESCE(
      NULLIF(trim(value->>'free_funded_prize_display_blurb'), ''),
      'Shows the declared cash prize on the cup card. Set max players to show if-full.'
    ),
  'free_funded_prize_amount_label',
    COALESCE(
      NULLIF(trim(value->>'free_funded_prize_amount_label'), ''),
      'Prize amount'
    )
),
updated_at = NOW()
WHERE key = 'tournament_chrome';
