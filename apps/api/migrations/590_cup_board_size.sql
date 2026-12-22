-- Per-cup FMJD board size. Global platform_settings.board_rules stays the app-wide default.
-- Existing cups inherit the current global size so live play stays unchanged.

ALTER TABLE hosted_events
  ADD COLUMN IF NOT EXISTS board_size INT;

ALTER TABLE tournaments
  ADD COLUMN IF NOT EXISTS board_size INT;

UPDATE hosted_events
SET board_size = (
  SELECT CASE
    WHEN COALESCE((value->>'size')::int, 0) IN (8, 10) THEN (value->>'size')::int
    ELSE 10
  END
  FROM platform_settings
  WHERE key = 'board_rules'
)
WHERE board_size IS NULL;

UPDATE tournaments
SET board_size = (
  SELECT CASE
    WHEN COALESCE((value->>'size')::int, 0) IN (8, 10) THEN (value->>'size')::int
    ELSE 10
  END
  FROM platform_settings
  WHERE key = 'board_rules'
)
WHERE board_size IS NULL;

UPDATE hosted_events
SET board_size = 10
WHERE board_size IS NULL OR board_size NOT IN (8, 10);

UPDATE tournaments
SET board_size = 10
WHERE board_size IS NULL OR board_size NOT IN (8, 10);

ALTER TABLE hosted_events
  ALTER COLUMN board_size SET NOT NULL;

ALTER TABLE tournaments
  ALTER COLUMN board_size SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'hosted_events_board_size_check'
  ) THEN
    ALTER TABLE hosted_events
      ADD CONSTRAINT hosted_events_board_size_check CHECK (board_size IN (8, 10));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tournaments_board_size_check'
  ) THEN
    ALTER TABLE tournaments
      ADD CONSTRAINT tournaments_board_size_check CHECK (board_size IN (8, 10));
  END IF;
END $$;

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'board_size_label', 'Board size',
  'board_size_blurb', 'This cup uses the selected board. New cups start from the app-wide FMJD board size.',
  'board_size_8_label', '8 × 8',
  'board_size_10_label', '10 × 10',
  'board_size_required', 'Choose a board size.',
  'err_board_size_invalid', 'Choose 8 × 8 or 10 × 10.'
),
updated_at = NOW()
WHERE key = 'events_organizer_chrome';

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'board_size_label', 'Board size',
  'board_size_blurb', 'This cup uses the selected board. New cups start from the app-wide FMJD board size.',
  'board_size_8_label', '8 × 8',
  'board_size_10_label', '10 × 10',
  'board_size_required', 'Choose a board size.',
  'err_board_size_invalid', 'Choose 8 × 8 or 10 × 10.'
),
updated_at = NOW()
WHERE key = 'tournament_chrome';

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'board_size_label', 'Board size',
  'board_size_8_label', '8 × 8',
  'board_size_10_label', '10 × 10'
),
updated_at = NOW()
WHERE key = 'events_player_chrome';

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'board_size_label', 'Board size',
  'board_size_8_label', '8 × 8',
  'board_size_10_label', '10 × 10'
),
updated_at = NOW()
WHERE key = 'tournaments_player_chrome';

