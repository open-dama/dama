-- Host sizes 128 and 256 cost more than Unlimited, so nobody had a reason to pick them.
-- Lower only the seeded defaults (ETB 600/800, USD 60/80), and only while Unlimited is dearer
-- than the new price. Migrations re-run on every API boot: the marker row makes this one-time,
-- so later admin price edits are kept.

UPDATE platform_settings AS p
SET value = jsonb_set(
  p.value,
  '{sizes}',
  (
    SELECT jsonb_agg(
      s.elem
      || CASE
        WHEN n.etb IS NOT NULL
          AND (s.elem->>'host_fee_ethiopia_amount')::numeric = n.old_etb
          AND upper(s.elem->>'host_fee_ethiopia_currency') = 'ETB'
          AND u.etb > n.etb
        THEN jsonb_build_object('host_fee_ethiopia_amount', n.etb, 'host_fee_amount', n.etb)
        ELSE '{}'::jsonb
      END
      || CASE
        WHEN n.usd IS NOT NULL
          AND (s.elem->>'host_fee_global_amount')::numeric = n.old_usd
          AND upper(s.elem->>'host_fee_global_currency') = 'USD'
          AND u.usd > n.usd
        THEN jsonb_build_object('host_fee_global_amount', n.usd)
        ELSE '{}'::jsonb
      END
      ORDER BY s.ord
    )
    FROM jsonb_array_elements(p.value->'sizes') WITH ORDINALITY AS s(elem, ord)
    LEFT JOIN (
      VALUES
        ('size_128', 600::numeric, 450::numeric, 60::numeric, 45::numeric),
        ('size_256', 800::numeric, 480::numeric, 80::numeric, 48::numeric)
    ) AS n(id, old_etb, etb, old_usd, usd) ON n.id = s.elem->>'id'
    LEFT JOIN (
      SELECT
        (e->>'host_fee_ethiopia_amount')::numeric AS etb,
        (e->>'host_fee_global_amount')::numeric AS usd
      FROM platform_settings c, jsonb_array_elements(c.value->'sizes') AS e
      WHERE c.key = 'events_catalog' AND e->>'id' = 'size_unlimited'
      LIMIT 1
    ) AS u ON TRUE
  )
),
updated_at = NOW()
WHERE p.key = 'events_catalog'
  AND jsonb_typeof(p.value->'sizes') = 'array'
  AND jsonb_array_length(p.value->'sizes') > 0
  AND NOT EXISTS (
    SELECT 1 FROM platform_settings WHERE key = 'host_fee_below_unlimited_applied'
  );

INSERT INTO platform_settings (key, value)
VALUES ('host_fee_below_unlimited_applied', '{"applied": true}'::jsonb)
ON CONFLICT (key) DO NOTHING;
