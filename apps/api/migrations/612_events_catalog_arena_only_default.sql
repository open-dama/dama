-- Default Events catalog formats: only Arena stays enabled.
-- Admin can turn Knockout, Round robin, Swiss, and Groups to knockout back on.
-- Idempotent. Does not change labels, sizes, min players, or existing cups.

UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{formats}',
  (
    SELECT COALESCE(jsonb_agg(
      elem || jsonb_build_object(
        'enabled',
        lower(trim(COALESCE(elem->>'id', ''))) = 'arena'
      )
      ORDER BY COALESCE((elem->>'sort_order')::int, 99), elem->>'id'
    ), '[]'::jsonb)
    FROM jsonb_array_elements(COALESCE(value->'formats', '[]'::jsonb)) AS elem
  )
),
updated_at = NOW()
WHERE key = 'events_catalog'
  AND jsonb_typeof(value->'formats') = 'array';

-- Create forms default to the enabled Arena format.
UPDATE platform_settings
SET value = value || jsonb_build_object(
  'hosted_event_default_format', 'arena',
  'tournament_default_format', 'arena'
),
updated_at = NOW()
WHERE key = 'client_enums';
