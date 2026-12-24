-- Official tournaments: private/public visibility, join codes, and admin/player chrome.
-- Existing cups stay public. Idempotent. No client hardcoding.

ALTER TABLE tournaments
  ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'public';

ALTER TABLE tournaments
  ADD COLUMN IF NOT EXISTS join_code TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tournaments_visibility_ok'
  ) THEN
    ALTER TABLE tournaments
      ADD CONSTRAINT tournaments_visibility_ok
      CHECK (visibility IN ('private', 'public'));
  END IF;
END $$;

UPDATE tournaments
SET visibility = 'public'
WHERE visibility IS NULL OR trim(visibility) = '';

DO $$
DECLARE
  alphabet text;
  code_len int;
  rec record;
  candidate text;
  i int;
  tries int;
BEGIN
  SELECT COALESCE(NULLIF(trim(value->>'join_code_alphabet'), ''), 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'),
         COALESCE(NULLIF(trim(value->>'join_code_length'), '')::int, 6)
    INTO alphabet, code_len
  FROM platform_settings
  WHERE key = 'events_catalog';
  IF alphabet IS NULL OR alphabet = '' THEN
    alphabet := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  END IF;
  IF code_len IS NULL OR code_len < 4 OR code_len > 16 THEN
    code_len := 6;
  END IF;
  FOR rec IN
    SELECT id FROM tournaments
    WHERE join_code IS NULL OR trim(join_code) = ''
  LOOP
    tries := 0;
    LOOP
      candidate := '';
      FOR i IN 1..code_len LOOP
        candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
      END LOOP;
      EXIT WHEN NOT EXISTS (
        SELECT 1 FROM tournaments WHERE upper(trim(join_code)) = candidate
      );
      tries := tries + 1;
      IF tries > 40 THEN
        RAISE EXCEPTION 'official tournament join code allocation failed';
      END IF;
    END LOOP;
    UPDATE tournaments SET join_code = candidate WHERE id = rec.id;
  END LOOP;
END $$;

ALTER TABLE tournaments
  ALTER COLUMN join_code SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS tournaments_join_code_uidx
  ON tournaments (upper(trim(join_code)));

CREATE INDEX IF NOT EXISTS idx_tournaments_visibility_status
  ON tournaments (visibility, status, created_at DESC);

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'visibility_label', COALESCE(NULLIF(trim(value->>'visibility_label'), ''), 'Visibility'),
  'visibility_public_label', COALESCE(NULLIF(trim(value->>'visibility_public_label'), ''), 'Public'),
  'visibility_private_label', COALESCE(NULLIF(trim(value->>'visibility_private_label'), ''), 'Private'),
  'visibility_public_blurb', COALESCE(NULLIF(trim(value->>'visibility_public_blurb'), ''), 'Listed in Official tournaments. Any signed-in player can enroll.'),
  'visibility_private_blurb', COALESCE(NULLIF(trim(value->>'visibility_private_blurb'), ''), 'Hidden from Official browse. Players join with the cup join code.'),
  'join_code_label', COALESCE(NULLIF(trim(value->>'join_code_label'), ''), 'Join code'),
  'col_visibility', COALESCE(NULLIF(trim(value->>'col_visibility'), ''), 'Visibility'),
  'err_invalid_visibility', COALESCE(NULLIF(trim(value->>'err_invalid_visibility'), ''), 'Choose Public or Private.')
),
updated_at = NOW()
WHERE key = 'tournament_chrome';

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'official_join_code_label', COALESCE(NULLIF(trim(value->>'official_join_code_label'), ''), 'Official join code'),
  'official_join_code_placeholder', COALESCE(NULLIF(trim(value->>'official_join_code_placeholder'), ''), 'Enter the Official cup join code'),
  'official_join_code_action', COALESCE(NULLIF(trim(value->>'official_join_code_action'), ''), 'Open cup'),
  'official_join_code_not_found', COALESCE(NULLIF(trim(value->>'official_join_code_not_found'), ''), 'No Official cup matches that join code.')
),
updated_at = NOW()
WHERE key = 'tournaments_player_chrome';
