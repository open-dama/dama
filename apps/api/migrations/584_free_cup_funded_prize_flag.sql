-- Free cup cash prizes (default OFF).
-- When OFF, free tournaments and hosted events keep today's no-wallet-prize path.
-- When ON, a free cup may lock a real prize and settle to wallets after the dispute window.

INSERT INTO feature_flags (key, enabled, payload)
VALUES ('free_cup_funded_prize_enabled', FALSE, '{}'::jsonb)
ON CONFLICT (key) DO NOTHING;

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{toggles}',
  COALESCE(value->'toggles', '[]'::jsonb) || CASE
    WHEN EXISTS (
      SELECT 1 FROM jsonb_array_elements(COALESCE(value->'toggles', '[]'::jsonb)) t
      WHERE t->>'key' = 'free_cup_funded_prize_enabled'
    ) THEN '[]'::jsonb
    ELSE jsonb_build_array(jsonb_build_object(
      'key', 'free_cup_funded_prize_enabled',
      'title', 'Free cup cash prizes',
      'description', 'When on, free tournaments and community events can lock a real prize and pay winners to wallets after the dispute window. When off, free cups stay join free with no wallet prize.',
      'kind', 'boolean',
      'state_field', 'freeCupFundedPrizeEnabled'
    ))
  END
),
updated_at = NOW()
WHERE key = 'feature_flag_catalog';

UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{toggles}',
  (
    SELECT COALESCE(jsonb_agg(
      CASE
        WHEN elem->>'key' = 'free_cup_funded_prize_enabled'
          THEN elem || jsonb_build_object(
            'state_field', 'freeCupFundedPrizeEnabled',
            'title', COALESCE(NULLIF(trim(elem->>'title'), ''), 'Free cup cash prizes'),
            'description', COALESCE(
              NULLIF(trim(elem->>'description'), ''),
              'When on, free tournaments and community events can lock a real prize and pay winners to wallets after the dispute window. When off, free cups stay join free with no wallet prize.'
            )
          )
        ELSE elem
      END
    ), '[]'::jsonb)
    FROM jsonb_array_elements(COALESCE(value->'toggles', '[]'::jsonb)) AS elem
  )
),
updated_at = NOW()
WHERE key = 'feature_flag_catalog';

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'err_free_funded_prize_amount_required',
    COALESCE(
      NULLIF(trim(value->>'err_free_funded_prize_amount_required'), ''),
      'Enter the prize amount for this free cup.'
    ),
  'free_funded_prize_blurb',
    COALESCE(
      NULLIF(trim(value->>'free_funded_prize_blurb'), ''),
      'Players join free. The prize amount is locked and paid to winner wallets after the dispute window.'
    )
),
updated_at = NOW()
WHERE key = 'tournament_chrome';

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'err_free_funded_prize_guarantee_required',
    COALESCE(
      NULLIF(trim(value->>'err_free_funded_prize_guarantee_required'), ''),
      'Lock a guaranteed prize amount before creating this free cup.'
    ),
  'free_funded_prize_blurb',
    COALESCE(
      NULLIF(trim(value->>'free_funded_prize_blurb'), ''),
      'Players join free. The guaranteed prize is held from your wallet and paid to winner wallets after the dispute window.'
    )
),
updated_at = NOW()
WHERE key = 'events_organizer_chrome';
