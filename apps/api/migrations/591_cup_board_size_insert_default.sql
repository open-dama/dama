-- Keep existing cup create inserts working when board_size is omitted.
-- New clients still store the creator-selected 8 or 10. Global FMJD rules stay unchanged.

CREATE OR REPLACE FUNCTION dama_cup_board_size_fill()
RETURNS trigger AS $$
DECLARE
  global_size INT;
BEGIN
  IF NEW.board_size IS NULL THEN
    SELECT CASE
      WHEN COALESCE((value->>'size')::int, 0) IN (8, 10) THEN (value->>'size')::int
      ELSE 10
    END
    INTO global_size
    FROM platform_settings
    WHERE key = 'board_rules';
    IF global_size IS NULL OR global_size NOT IN (8, 10) THEN
      global_size := 10;
    END IF;
    NEW.board_size := global_size;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS hosted_events_board_size_fill ON hosted_events;
CREATE TRIGGER hosted_events_board_size_fill
  BEFORE INSERT ON hosted_events
  FOR EACH ROW
  EXECUTE FUNCTION dama_cup_board_size_fill();

DROP TRIGGER IF EXISTS tournaments_board_size_fill ON tournaments;
CREATE TRIGGER tournaments_board_size_fill
  BEFORE INSERT ON tournaments
  FOR EACH ROW
  EXECUTE FUNCTION dama_cup_board_size_fill();
