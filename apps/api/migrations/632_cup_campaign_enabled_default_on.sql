-- Cup sponsor campaigns: admin default ON.
-- Apply this file once after 623. Cups with no campaign stay unchanged.
-- Official and Community prize commission flags stay off.
-- Admin can still turn Cup campaign off in console.
-- Re-applying this file turns Cup campaign back ON when it is currently FALSE.

INSERT INTO feature_flags (key, enabled, payload)
VALUES ('cup_campaign_enabled', TRUE, '{}'::jsonb)
ON CONFLICT (key) DO NOTHING;

UPDATE feature_flags
SET enabled = TRUE,
    updated_at = NOW()
WHERE key = 'cup_campaign_enabled'
  AND enabled = FALSE;
