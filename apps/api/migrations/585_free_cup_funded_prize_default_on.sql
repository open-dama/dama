-- Free cup cash prizes: admin default ON.
-- Apply this file once after 584. Existing showcase free cups stay unchanged because
-- their prize display remains off. Admin can still turn the toggle off in console.
-- Re-applying this file turns the flag back ON.

INSERT INTO feature_flags (key, enabled, payload)
VALUES ('free_cup_funded_prize_enabled', TRUE, '{}'::jsonb)
ON CONFLICT (key) DO NOTHING;

UPDATE feature_flags
SET enabled = TRUE,
    updated_at = NOW()
WHERE key = 'free_cup_funded_prize_enabled'
  AND enabled = FALSE;
