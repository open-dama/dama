-- Global paid games switch (default OFF).
-- When OFF, create flows are forced to free mode across hosted events and tournaments.

INSERT INTO feature_flags (key, enabled, payload)
VALUES ('paid_games_enabled', FALSE, '{}'::jsonb)
ON CONFLICT (key) DO NOTHING;

UPDATE platform_settings
SET value = jsonb_set(
  COALESCE(value, '{}'::jsonb),
  '{toggles}',
  COALESCE(value->'toggles', '[]'::jsonb) || CASE
    WHEN EXISTS (
      SELECT 1 FROM jsonb_array_elements(COALESCE(value->'toggles', '[]'::jsonb)) t
      WHERE t->>'key' = 'paid_games_enabled'
    ) THEN '[]'::jsonb
    ELSE jsonb_build_array(jsonb_build_object(
      'key', 'paid_games_enabled',
      'title', 'Paid game creation',
      'description', 'When off, all newly created tournaments and hosted events are forced to free entry.',
      'kind', 'boolean',
      'state_field', 'paidGamesEnabled'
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
        WHEN elem->>'key' = 'paid_games_enabled'
          THEN elem || jsonb_build_object(
            'state_field', 'paidGamesEnabled',
            'title', COALESCE(NULLIF(trim(elem->>'title'), ''), 'Paid game creation'),
            'description', COALESCE(
              NULLIF(trim(elem->>'description'), ''),
              'When off, all newly created tournaments and hosted events are forced to free entry.'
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
