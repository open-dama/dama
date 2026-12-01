-- Heal incomplete / illegal board_rules back onto an allowlisted draughts size.
-- Engine allowlist: size 8 (classic 3×4=12) or size 10 (FMJD 4×5=20).
-- Idempotent: only rewrites rows that fail validation.

UPDATE platform_settings
SET
  value = CASE
    WHEN COALESCE((value->>'size')::int, 0) = 8
      THEN jsonb_build_object(
        'size', 8,
        'pieces_per_side', 12,
        'setup_rows', 3,
        'variant', COALESCE(NULLIF(btrim(value->>'variant'), ''), 'fmjd_international')
      )
    ELSE jsonb_build_object(
      'size', 10,
      'pieces_per_side', 20,
      'setup_rows', 4,
      'variant', COALESCE(NULLIF(btrim(value->>'variant'), ''), 'fmjd_international')
    )
  END,
  updated_at = NOW()
WHERE key = 'board_rules'
  AND (
    jsonb_typeof(value) <> 'object'
    OR NULLIF(btrim(value->>'variant'), '') IS NULL
    OR COALESCE((value->>'size')::int, 0) NOT IN (8, 10)
    OR COALESCE((value->>'setup_rows')::int, 0) <= 0
    OR COALESCE((value->>'setup_rows')::int, 0) * 2 >= COALESCE((value->>'size')::int, 0)
    OR COALESCE((value->>'pieces_per_side')::int, 0)
      <> (COALESCE((value->>'setup_rows')::int, 0) * (COALESCE((value->>'size')::int, 0) / 2))
  );
