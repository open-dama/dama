-- Go Live toolkit: default ON (same heal pattern as prize_pool_display marketing-on).
-- Additive only. Does not drop or delete. Does not store YouTube stream keys.
-- Admin can still turn the flag off in console; re-applying migrations re-asserts ON
-- when currently FALSE (platform default for this toolkit).

INSERT INTO feature_flags (key, enabled, payload)
VALUES ('go_live_enabled', TRUE, '{}'::jsonb)
ON CONFLICT (key) DO NOTHING;

UPDATE feature_flags
SET enabled = TRUE,
    updated_at = NOW()
WHERE key = 'go_live_enabled'
  AND enabled = FALSE;
