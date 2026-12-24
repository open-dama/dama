-- Arena win rewards: store per cup-type max wins as JSON numbers.
-- 598 soft-filled those keys from text, which blocks settings load.
-- Soft-fix only. Does not turn the program on. No em dashes.

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'max_wins_paid', COALESCE(NULLIF(value->>'max_wins_paid', '')::int, (value->>'max_paid_wins_per_player_cup')::int),
  'max_wins_funded_free', COALESCE(NULLIF(value->>'max_wins_funded_free', '')::int, (value->>'max_paid_wins_per_player_cup')::int),
  'max_wins_showcase_free', COALESCE(NULLIF(value->>'max_wins_showcase_free', '')::int, (value->>'max_paid_wins_per_player_cup')::int)
),
    updated_at = NOW()
WHERE key = 'arena_win_rewards'
  AND (
    jsonb_typeof(value->'max_wins_paid') IS DISTINCT FROM 'number'
    OR jsonb_typeof(value->'max_wins_funded_free') IS DISTINCT FROM 'number'
    OR jsonb_typeof(value->'max_wins_showcase_free') IS DISTINCT FROM 'number'
  );
